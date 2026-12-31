import SwiftUI

/// The terminals this device opened, on the gateway's machine and on the owner's computers.
@MainActor
@Observable
final class TerminalsModel {
    private(set) var sessions: [TerminalSession] = []
    private(set) var loaded = false
    private(set) var opening = false
    /// Nothing connects once the screen is gone, however late an answer comes.
    @ObservationIgnored private var visible = false
    var selected: String?
    var error: String?

    var current: TerminalSession? { sessions.first { $0.id == selected } ?? sessions.last }

    /// Brings back the shells left running, then reconnects the ones on screen.
    func appear(_ session: SessionStore) async {
        guard let api = session.api as? any NuoComputersAPI else { return }
        visible = true
        async let computers: Void = ComputersStore.shared.load(session)
        do {
            for info in try await api.terminals() { add(info, session) }
            error = nil
        } catch is CancellationError {
        } catch {
            self.error = error.localizedDescription
        }
        await computers
        loaded = true
        guard visible else { return }
        for terminal in sessions { terminal.start() }
    }

    func disappear() {
        visible = false
        for terminal in sessions { terminal.stop() }
    }

    func open(target: String, _ session: SessionStore) async {
        guard let api = session.api as? any NuoComputersAPI, !opening else { return }
        opening = true
        defer { opening = false }
        do {
            let terminal = add(try await api.openTerminal(target: target, folder: nil, run: nil), session)
            if visible { terminal.start() }
            selected = terminal.id
            error = nil
        } catch NuoError.stepUpCancelled {
        } catch {
            self.error = error.localizedDescription
        }
    }

    func close(_ terminal: TerminalSession, _ session: SessionStore) async {
        terminal.stop()
        sessions.removeAll { $0.id == terminal.id }
        if selected == terminal.id { selected = sessions.last?.id }
        guard !terminal.hasEnded, let api = session.api as? any NuoComputersAPI else { return }
        do {
            try await api.closeTerminal(id: terminal.id)
        } catch NuoError.notFound {
        } catch {
            self.error = error.localizedDescription
        }
    }

    /// The list and the opening of a terminal can both bring the same one, in any order.
    @discardableResult
    private func add(_ info: TerminalInfo, _ session: SessionStore) -> TerminalSession {
        if let known = sessions.first(where: { $0.id == info.id }) { return known }
        let terminal = TerminalSession(info: info, transport: session.makeTerminalTransport(info))
        sessions.append(terminal)
        return terminal
    }
}

struct TerminalScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(WorkspaceRouter.self) private var workspace
    @Environment(\.scenePhase) private var scenePhase
    let onClose: () -> Void
    @State private var model = TerminalsModel()
    @State private var computers = ComputersStore.shared
    @State private var lock = AppLock.shared
    @State private var confirmClose: TerminalSession?

    var body: some View {
        VStack(spacing: 0) {
            topBar
            if model.sessions.count > 1 { tabStrip }
            content
        }
        .background(Color.canvas)
        .task(id: workspace.terminal) {
            // Opened from a project, while this window may already be there.
            await model.appear(session)
            guard let asked = workspace.terminal else { return }
            model.selected = asked
        }
        .onDisappear { model.disappear() }
        #if os(iOS)
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { model.disappear() } else if phase == .active { Task { await model.appear(session) } }
        }
        #endif
        .alert("Terminal", isPresented: Binding(get: { model.error != nil }, set: { if !$0 { model.error = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(model.error ?? "")
        }
        .confirmationDialog("Close this terminal?", isPresented: Binding(get: { confirmClose != nil }, set: { if !$0 { confirmClose = nil } }), titleVisibility: .visible) {
            Button("Close Terminal", role: .destructive) {
                guard let terminal = confirmClose else { return }
                Task { await model.close(terminal, session) }
            }
        } message: {
            Text("What runs in it is stopped.")
        }
    }

    private var topBar: some View {
        HStack(spacing: 12) {
            Button("Done", action: onClose)
                .font(.body.weight(.semibold))
                .foregroundStyle(Color.accentInk)
            Spacer(minLength: 0)
            VStack(spacing: 1) {
                Text(model.current?.title ?? String(localized: "Terminal"))
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color.ink)
                    .lineLimit(1)
                if let current = model.current { status(current) }
            }
            Spacer(minLength: 0)
            newMenu {
                Image(systemName: "plus").font(.title3).foregroundStyle(Color.ink)
            }
            .menuIndicator(.hidden)
            .fixedSize()
            .accessibilityLabel("New terminal")
            if let current = model.current {
                Button { askClose(current) } label: {
                    Image(systemName: "xmark.circle").font(.title3).foregroundStyle(Color.ink)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Close Terminal")
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(Color.card)
        .overlay(alignment: .bottom) { Divider() }
    }

    @ViewBuilder
    private func status(_ terminal: TerminalSession) -> some View {
        switch terminal.phase {
        case .connecting: Text("Connecting…").font(.caption2).foregroundStyle(Color.text2)
        case .ready: Text(terminal.title == terminal.info.targetName ? String(localized: "Online") : terminal.info.targetName).font(.caption2).foregroundStyle(Color.text2).lineLimit(1)
        case .offline: Text("Connection lost, retrying…").font(.caption2).foregroundStyle(Color.bad)
        case .away: Text("Available at home or on the VPN").font(.caption2).foregroundStyle(Color.bad)
        case .locked: Text("Confirm it's you to reconnect").font(.caption2).foregroundStyle(Color.bad)
        case .ended: Text("Ended").font(.caption2).foregroundStyle(Color.text2)
        }
    }

    private var tabStrip: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ForEach(model.sessions) { terminal in
                    let active = terminal.id == model.current?.id
                    Button { model.selected = terminal.id } label: {
                        Text(terminal.title)
                            .font(.caption.weight(active ? .semibold : .regular))
                            .lineLimit(1)
                            .frame(maxWidth: 180)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .foregroundStyle(active ? Color.onInk : Color.ink)
                            .background(active ? Color.inkFill : Color.chip, in: Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 6)
        }
        .background(Color.card)
    }

    @ViewBuilder
    private var content: some View {
        if lock.showsLock {
            // Out of the window, the emulator cannot keep the keyboard: nothing typed at the lock screen reaches a shell.
            Color.canvas
        } else if let terminal = model.current {
            VStack(spacing: 0) {
                TerminalSurface(emulator: terminal.emulator)
                    .id(terminal.id)
                    .padding(.horizontal, 6)
                    .padding(.top, 6)
                    .background(Color(hex: 0x171717))
                if case let .ended(message) = terminal.phase {
                    Text(message)
                        .font(.callout)
                        .foregroundStyle(Color.text2)
                        .frame(maxWidth: .infinity)
                        .padding(12)
                        .background(Color.card)
                } else if terminal.phase == .locked {
                    // Away from home each connection takes a Face ID: after a refusal, only this button asks again.
                    Button("Reconnect") { terminal.start() }
                        .buttonStyle(.borderedProminent).foregroundStyle(Color.onAccent)
                        .frame(maxWidth: .infinity)
                        .padding(12)
                        .background(Color.card)
                }
            }
        } else if !model.loaded || model.opening {
            ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            ContentUnavailableView {
                Label("No Terminal Open", systemImage: "terminal")
            } description: {
                Text("Open a shell on the gateway's machine or on one of your computers. Each one asks for Face ID, and keeps running when you leave this screen.")
            } actions: {
                newMenu { Text("New terminal") }
                    .buttonStyle(.borderedProminent).foregroundStyle(Color.onAccent)
                    .fixedSize()
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private func newMenu(@ViewBuilder label: () -> some View) -> some View {
        Menu {
            Button { open(TerminalInfo.gateway) } label: { Label("The gateway's machine", systemImage: "server.rack") }
            ForEach(computers.list.filter(\.access.terminal)) { computer in
                Button { open(computer.id) } label: {
                    Label(computer.online ? computer.name : String(localized: "\(computer.name) (offline)"), systemImage: "laptopcomputer")
                }
                .disabled(!computer.online || computer.refuses("terminal"))
            }
        } label: {
            label()
        }
        .disabled(model.opening)
    }

    private func open(_ target: String) {
        workspace.terminal = nil
        Task { await model.open(target: target, session) }
    }

    private func askClose(_ terminal: TerminalSession) {
        if terminal.hasEnded { Task { await model.close(terminal, session) } } else { confirmClose = terminal }
    }
}

/// Hosts the emulator's view, which outlives this one.
#if canImport(UIKit)
private struct TerminalSurface: UIViewRepresentable {
    let emulator: TerminalEmulator

    func makeUIView(context: Context) -> UIView { host(emulator.view, in: UIView()) }
    func updateUIView(_ view: UIView, context: Context) {}
}
#else
private struct TerminalSurface: NSViewRepresentable {
    let emulator: TerminalEmulator

    func makeNSView(context: Context) -> NSView { host(emulator.view, in: NSView()) }
    func updateNSView(_ view: NSView, context: Context) {}
}
#endif

private extension TerminalSurface {
    func host(_ view: TerminalPlatformView, in container: TerminalPlatformView) -> TerminalPlatformView {
        view.removeFromSuperview()
        view.translatesAutoresizingMaskIntoConstraints = false
        container.addSubview(view)
        NSLayoutConstraint.activate([
            view.leadingAnchor.constraint(equalTo: container.leadingAnchor),
            view.trailingAnchor.constraint(equalTo: container.trailingAnchor),
            view.topAnchor.constraint(equalTo: container.topAnchor),
            view.bottomAnchor.constraint(equalTo: container.bottomAnchor),
        ])
        // Once it is in a window.
        Task { emulator.focus() }
        return container
    }
}

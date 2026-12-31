import SwiftUI

/// Settings › Computers: the Macs the gateway may use, and what it may use on each.
struct ComputersView: View {
    @Environment(SessionStore.self) private var session
    @State private var store = ComputersStore.shared
    @State private var adding = false

    var body: some View {
        GroupedList {
            if let error = store.error {
                Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
            }
            Section {
                ForEach(store.list) { computer in
                    NavigationLink {
                        ComputerView(id: computer.id)
                    } label: {
                        ComputerRow(computer: computer)
                    }
                }
                Button { adding = true } label: {
                    Label("Add a Computer", systemImage: "plus.circle.fill").foregroundStyle(Color.accentInk)
                }
                .buttonStyle(.plain)
            } footer: {
                Text("Your gateway stays on its server. A small program on your Mac connects to it, so your bots and you can use the Mac's browser, files and terminal from any device.")
            }
            .listRowBackground(Color.card)
            #if os(iOS)
            Section {
                SettingsButton("Terminal", icon: "terminal") { WorkspaceRouter.shared.showsTerminal = true }
                SettingsButton("Code", icon: "chevron.left.forwardslash.chevron.right") { WorkspaceRouter.shared.showCode(nil) }
            } footer: {
                Text("On one of these computers or on the gateway.")
            }
            .listRowBackground(Color.card)
            #endif
        }
        .overlay { if !store.loaded { ProgressView() } }
        #if os(iOS)
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .navigationTitle("Computers")
        .task { await store.load(session) }
        .refreshable { await store.load(session) }
        .sheet(isPresented: $adding) { AddComputerSheet() }
    }
}

private struct ComputerRow: View {
    let computer: Computer

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: "laptopcomputer").font(.title3).foregroundStyle(Color.ink).frame(width: 28)
            VStack(alignment: .leading, spacing: 3) {
                Text(computer.name).foregroundStyle(Color.ink).lineLimit(1)
                HStack(spacing: 5) {
                    Circle().fill(computer.online ? Color.good : Color.text3).frame(width: 7, height: 7)
                    Text(ComputerStatus.text(computer)).font(.footnote).foregroundStyle(Color.text2).lineLimit(1)
                }
            }
        }
    }
}

enum ComputerStatus {
    static func text(_ computer: Computer) -> String {
        if computer.online { return String(localized: "Online") }
        guard let seen = computer.lastSeenAt else { return String(localized: "Never connected") }
        return String(localized: "Offline, seen \(seen.formatted(.relative(presentation: .named)))")
    }
}

private struct ComputerView: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    let id: String
    @State private var store = ComputersStore.shared
    @State private var error: String?
    @State private var saving = false
    @State private var confirmRemove = false

    private var api: (any NuoComputersAPI)? { session.api as? any NuoComputersAPI }

    var body: some View {
        GroupedList {
            if let error {
                Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
            }
            if let computer = store.computer(id) {
                Section {
                    LabeledContent("Status") {
                        HStack(spacing: 6) {
                            Circle().fill(computer.online ? Color.good : Color.text3).frame(width: 8, height: 8)
                            Text(ComputerStatus.text(computer)).foregroundStyle(Color.text2)
                        }
                    }
                    LabeledContent("Added", value: computer.createdAt.formatted(date: .abbreviated, time: .omitted))
                }
                .listRowBackground(Color.card)

                feature(computer, "commands", on: computer.access.commands, title: "Commands and Files", symbol: "folder.badge.gearshape",
                        footer: "Bots with full access run commands on this computer on their own, as you. Bots set to ask show you each command first; read-only bots never can.") { .init(commands: $0) }
                feature(computer, "browser", on: computer.access.browser, title: "Browser", symbol: "safari",
                        footer: "Bots drive a separate Chrome window on this computer, with Playwright. You sign in to sites there yourself. It never touches your everyday Chrome, but like any browser it can open and upload this computer's files.") { .init(browser: $0) }
                feature(computer, "terminal", on: computer.access.terminal, title: "Terminal", symbol: "terminal",
                        footer: "For you only: open a shell on this computer from your devices, with Face ID each time.") { .init(terminal: $0) }

                Section {
                    Button("Remove This Computer", role: .destructive) { confirmRemove = true }
                }
                .listRowBackground(Color.card)
            }
        }
        .disabled(saving)
        #if os(iOS)
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .navigationTitle(store.computer(id)?.name ?? "")
        .task { await store.load(session) }
        .confirmationDialog("Remove this computer?", isPresented: $confirmRemove, titleVisibility: .visible) {
            Button("Remove", role: .destructive) { Task { await remove() } }
        } message: {
            Text("It is disconnected at once, and its open terminals are closed. To use it again, add it with a new code.")
        }
    }

    private func feature(_ computer: Computer, _ name: String, on: Bool, title: LocalizedStringKey, symbol: String, footer: LocalizedStringKey,
                         change: @escaping (Bool) -> ComputerChange) -> some View
    {
        Section {
            Toggle(isOn: Binding(get: { on }, set: { value in Task { await save(change(value)) } })) {
                Label { Text(title) } icon: { Image(systemName: symbol).foregroundStyle(Color.ink) }
            }
            .tint(Color.accent)
            if on, computer.refuses(name) {
                Text("Refused in this computer's own companion settings.").font(.footnote).foregroundStyle(Color.bad)
            }
        } footer: {
            Text(footer)
        }
        .listRowBackground(Color.card)
    }

    private func save(_ change: ComputerChange) async {
        guard let api else { return }
        saving = true
        defer { saving = false }
        do {
            store.replace(try await api.updateComputer(id: id, change))
            error = nil
        } catch NuoError.stepUpCancelled {
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func remove() async {
        guard let api else { return }
        do {
            try await api.removeComputer(id: id)
            store.drop(id)
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

/// Shows the pairing code and what to run on the Mac, and closes once the Mac is there.
private struct AddComputerSheet: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var store = ComputersStore.shared
    @State private var code: ComputerCode?
    @State private var error: String?
    @State private var known: Set<String> = []

    private var command: String {
        let url = session.isDemo ? "https://\(session.gatewayDisplay)" : session.gatewayURL.absoluteString
        return "git clone https://github.com/mbenaiss/nuo && nuo/gateway/scripts/companion.sh install --url \(url)" + (url.hasPrefix("http://") ? " --insecure-http" : "")
    }

    var body: some View {
        NavigationStack {
            GroupedList {
                if let error {
                    Section {
                        Text(error).foregroundStyle(Color.bad)
                        Button("Try again") { Task { await create() } }
                    }
                    .listRowBackground(Color.card)
                }
                if let code {
                    Section {
                        Text(code.code)
                            .font(.system(.largeTitle, design: .monospaced).weight(.semibold))
                            .foregroundStyle(Color.ink)
                            .textSelection(.enabled)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                    } header: {
                        Text("Code")
                    } footer: {
                        Text("Valid once, until \(code.expiresAt.formatted(date: .omitted, time: .shortened)).")
                    }
                    .listRowBackground(Color.card)

                    Section {
                        Text(command)
                            .font(.system(.footnote, design: .monospaced))
                            .foregroundStyle(Color.ink)
                            .textSelection(.enabled)
                        Button { PlatformPasteboard.copy(command) } label: { Label("Copy", systemImage: "doc.on.doc") }
                    } header: {
                        Text("In the Mac's Terminal")
                    } footer: {
                        Text("The Mac needs Bun (bun.com) and must be at home or on the VPN. The installer asks for the code. Everything stays off until you turn it on here.")
                    }
                    .listRowBackground(Color.card)

                    Section {
                        HStack(spacing: 10) {
                            ProgressView().controlSize(.small)
                            Text("Waiting for the Mac…").foregroundStyle(Color.text2)
                        }
                    }
                    .listRowBackground(Color.card)
                }
            }
            .overlay { if code == nil, error == nil { ProgressView() } }
            #if os(iOS)
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .navigationTitle("Add a Computer")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.tint(Color.ink) } }
        }
        #if os(macOS)
        .frame(width: 520, height: 480)
        #endif
        .task {
            known = Set(store.list.map(\.id))
            await create()
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(3))
                guard !Task.isCancelled, code != nil else { continue }
                await store.load(session)
                if store.list.contains(where: { !known.contains($0.id) }) { return dismiss() }
            }
        }
    }

    private func create() async {
        guard let api = session.api as? any NuoComputersAPI else { return }
        error = nil
        do {
            code = try await api.createComputerCode()
        } catch NuoError.stepUpCancelled {
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

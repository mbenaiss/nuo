import SwiftUI

/// The gym session above the Coach's composer, for a session adapted in the chat: the set to do and « Set done »,
/// the rest counting down, or a rest started with no session at all.
struct CoachSessionBar: View {
    @Environment(SessionStore.self) private var session
    @State private var choosesRest = false

    private var store: MuscuStore { .shared }

    var body: some View {
        Group {
            if let current = store.running {
                let run = current.run
                let muscu = current.session
                if let rest = run.rest {
                    restRow(until: rest.until, title: rest.kind == .block ? String(localized: "Block change") : String(localized: "Rest"),
                            next: run.stepLabel(in: muscu))
                } else if run.allDone(in: muscu) {
                    openRow(title: String(localized: "All sets done"), detail: muscu.name)
                } else {
                    setRow(run: run, session: muscu)
                }
            } else if let freeRest = store.freeRest {
                restRow(until: freeRest.until, title: String(localized: "Rest"), next: String(localized: "Next set"))
            } else if store.run == nil {
                restChoices
            }
        }
        .animation(.snappy, value: store.running?.run.rest)
        .animation(.snappy, value: store.freeRest)
        .animation(.snappy, value: choosesRest)
        .task {
            store.attach(session.api)
            // Opened from the chat before the Muscu screen: the Coach's `nuo://muscu/use/…` needs the sessions.
            if store.catalog == nil { await store.load() }
        }
    }

    private func setRow(run: MuscuRun, session muscu: MuscuSession) -> some View {
        HStack(spacing: Spacing.sm) {
            Button(action: openMuscu) {
                VStack(alignment: .leading, spacing: 1) {
                    Text(run.stepLabel(in: muscu)).font(.footnote.weight(.semibold)).foregroundStyle(Color.ink)
                    Text(run.liftLabel(in: muscu)).font(.caption).foregroundStyle(Color.text2)
                }
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint("Opens the gym session")
            Button {
                store.completeSet()
            } label: {
                Label("Set done", systemImage: "checkmark").font(.footnote.weight(.semibold))
            }
            .buttonStyle(.borderedProminent)
            .tint(Color.accent)
        }
        .modifier(BarBackground())
    }

    private func restRow(until: Date, title: String, next: String) -> some View {
        HStack(spacing: Spacing.sm) {
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 6) {
                    Text(title).font(.footnote.weight(.semibold)).foregroundStyle(Color.accentInk)
                    // A rest that ends while this renders would make an empty range.
                    let now = Date.now
                    Text(timerInterval: now...max(until, now), countsDown: true)
                        .font(.footnote.weight(.bold).monospacedDigit())
                        .foregroundStyle(Color.ink)
                }
                Text("Up next: \(next)").font(.caption).foregroundStyle(Color.text2).lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Button {
                store.addRest(MuscuRestLink.moreRestSeconds)
            } label: {
                Text(verbatim: "+\(MuscuRestLink.moreRestSeconds) s").font(.footnote.weight(.semibold))
            }
            .buttonStyle(.bordered)
            Button("Skip") { store.endRest() }
                .font(.footnote.weight(.semibold))
                .buttonStyle(.bordered)
        }
        .tint(Color.accentInk)
        .modifier(BarBackground(tint: Color.accentSoft))
    }

    private func openRow(title: String, detail: String) -> some View {
        Button(action: openMuscu) {
            HStack(spacing: Spacing.sm) {
                Image(systemName: "dumbbell.fill").foregroundStyle(Color.accentInk)
                VStack(alignment: .leading, spacing: 1) {
                    Text(title).font(.footnote.weight(.semibold)).foregroundStyle(Color.ink)
                    Text(detail).font(.caption).foregroundStyle(Color.text2)
                }
                .lineLimit(1)
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Color.text3)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .modifier(BarBackground())
    }

    /// Folded to one chip while chatting about anything else.
    @ViewBuilder private var restChoices: some View {
        if choosesRest {
            HStack(spacing: 6) {
                ForEach(MuscuFreeRest.choices, id: \.self) { seconds in
                    Button {
                        choosesRest = false
                        store.startFreeRest(seconds)
                    } label: {
                        Text(MuscuFormat.clock(seconds))
                            .font(.footnote.weight(.semibold).monospacedDigit())
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.bordered)
                }
                Button {
                    choosesRest = false
                } label: {
                    Image(systemName: "xmark").font(.footnote.weight(.semibold))
                }
                .buttonStyle(.borderless)
                .accessibilityLabel("Close")
            }
            .tint(Color.accentInk)
            .modifier(BarBackground())
        } else {
            Button {
                Haptics.tap()
                choosesRest = true
            } label: {
                Label("Rest", systemImage: "timer")
                    .font(.footnote.weight(.medium))
                    .foregroundStyle(Color.ink)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .background(Color.card, in: Capsule())
                    .overlay(Capsule().strokeBorder(Color.line))
                    .contentShape(Capsule())
            }
            .buttonStyle(.plain)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityHint("Starts a rest between two sets")
        }
    }

    private func openMuscu() {
        Haptics.tap()
        WorkspaceRouter.shared.showsMuscu = true
    }
}

private struct BarBackground: ViewModifier {
    var tint: Color = .card

    func body(content: Content) -> some View {
        content
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(tint, in: RoundedRectangle(cornerRadius: Radius.lg))
            .overlay(RoundedRectangle(cornerRadius: Radius.lg).strokeBorder(Color.line))
    }
}

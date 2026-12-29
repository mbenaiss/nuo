import SwiftUI

/// The gym session above the Coach's composer, for a session adapted in the chat: the set to do and « Set done »,
/// the rest counting down, or a rest started with no session at all. A rest started here opens on the whole screen
/// (`MuscuRestTimer`); reduced, it stays in the bar, large enough to read while chatting.
struct CoachSessionBar: View {
    /// Puts the keyboard away before the timer covers the chat.
    let onTimer: () -> Void
    @Environment(SessionStore.self) private var session
    @State private var choosesRest = false

    private var store: MuscuStore { .shared }

    var body: some View {
        Group {
            if let rest = store.rest {
                restRow(rest)
            } else if let current = store.running {
                let run = current.run
                let muscu = current.session
                if run.allDone(in: muscu) {
                    openRow(title: String(localized: "All sets done"), detail: muscu.name)
                } else {
                    setRow(run: run, session: muscu)
                }
            } else if let run = store.run, !run.uploaded {
                openRow(title: String(localized: "Session finished"), detail: String(localized: "To check and save"))
            } else {
                restChoices
            }
        }
        .animation(.snappy, value: store.rest)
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
            // For a set told to the Coach, who notes it in the session.
            Button {
                store.startRest()
                openTimer()
            } label: {
                Label("Rest", systemImage: "timer").labelStyle(.iconOnly).font(.footnote.weight(.semibold))
            }
            .buttonStyle(.bordered)
            .tint(Color.accentInk)
            Button {
                store.completeSet()
                // The last set has no rest after it.
                if store.rest != nil { openTimer() }
            } label: {
                Label("Set done", systemImage: "checkmark").font(.footnote.weight(.semibold))
            }
            .buttonStyle(.borderedProminent)
            .tint(Color.accent)
        }
        .modifier(BarBackground())
    }

    private func restRow(_ rest: MuscuRestLink.Rest) -> some View {
        TimelineView(.periodic(from: .now, by: 0.2)) { context in
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: Spacing.xs) {
                    Text(rest.title).fontWeight(.semibold).foregroundStyle(Color.accentInk).layoutPriority(1)
                    Text("Up next: \(rest.next)").foregroundStyle(Color.text2)
                }
                .font(.footnote)
                .lineLimit(1)
                HStack(spacing: Spacing.sm) {
                    Button {
                        Haptics.tap()
                        openTimer()
                    } label: {
                        HStack(spacing: Spacing.xs) {
                            Text(verbatim: MuscuFormat.clock(rest.left(at: context.date)))
                                .font(.system(size: 52, weight: .heavy, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(Color.ink)
                                .lineLimit(1)
                                .minimumScaleFactor(0.6)
                            Image(systemName: "arrow.up.left.and.arrow.down.right")
                                .font(.footnote.weight(.semibold))
                                .foregroundStyle(Color.accentInk)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityHint("Shows the timer full screen")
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
                ProgressView(value: rest.fractionLeft(at: context.date)).tint(Color.accent).accessibilityHidden(true)
            }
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
                        openTimer()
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
            HStack(spacing: Spacing.xs) {
                Button {
                    Haptics.tap()
                    choosesRest = true
                } label: {
                    chip(Label("Rest", systemImage: "timer"))
                }
                .accessibilityHint("Starts a rest between two sets")
                if store.run == nil, let next = store.session {
                    Button(action: openMuscu) {
                        chip(Label(next.name, systemImage: "dumbbell.fill"))
                    }
                    .accessibilityHint("Opens the gym session")
                }
            }
            .buttonStyle(.plain)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func chip(_ label: some View) -> some View {
        label
            .font(.footnote.weight(.medium))
            .foregroundStyle(Color.ink)
            .lineLimit(1)
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(Color.card, in: Capsule())
            .overlay(Capsule().strokeBorder(Color.line))
            .contentShape(Capsule())
    }

    private func openTimer() {
        onTimer()
        WorkspaceRouter.shared.showsRest = true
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

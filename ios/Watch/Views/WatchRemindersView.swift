import SwiftUI
import WatchKit
import WidgetKit

/// Today's and the coming reminders, ticked off with one tap (the watch's token may mark them done).
struct WatchRemindersView: View {
    @Environment(WatchSession.self) private var session
    @State private var snapshot: WidgetRemindersSnapshot?
    @State private var ticked: Set<String> = []
    @State private var failure: String?

    var body: some View {
        List {
            if let snapshot {
                let items = snapshot.visible(at: .now, limit: 12)
                if snapshot.status == .offline {
                    Label("Offline", systemImage: "wifi.slash")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                        .listRowBackground(Color.clear)
                }
                if items.isEmpty {
                    Text("Nothing to do")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .listRowBackground(Color.clear)
                }
                ForEach(items) { item in
                    Button { tick(item) } label: {
                        ReminderRow(item: item, ticked: ticked.contains(item.id))
                    }
                    .disabled(ticked.contains(item.id))
                }
                if let failure {
                    Label(failure, systemImage: "exclamationmark.triangle.fill")
                        .font(.caption2)
                        .foregroundStyle(Color.accent)
                        .listRowBackground(Color.clear)
                }
            } else {
                ProgressView().frame(maxWidth: .infinity).listRowBackground(Color.clear)
            }
        }
        .navigationTitle("Reminders")
        .task { await load() }
        .refreshable { await load() }
    }

    private func load() async {
        snapshot = session.isDemo ? .demo : await RemindersLoader.load(gateway: .watch())
    }

    private func tick(_ item: ReminderWireItem) {
        ticked.insert(item.id)
        failure = nil
        WKInterfaceDevice.current().play(.success)
        guard !session.isDemo else { return }
        Task {
            do {
                guard let gateway = WidgetGateway.watch() else { throw WatchError.offline }
                try await gateway.setReminderDone(id: item.id, done: true)
                RemindersLoader.markDone(item.id)
                WidgetCenter.shared.reloadTimelines(ofKind: RemindersComplication.kind)
            } catch {
                ticked.remove(item.id)
                failure = String(localized: "Not ticked off: try again.")
                WKInterfaceDevice.current().play(.failure)
            }
        }
    }
}

private struct ReminderRow: View {
    let item: ReminderWireItem
    let ticked: Bool

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: ticked ? "checkmark.circle.fill" : "circle")
                .font(.system(size: 18))
                .foregroundStyle(ticked ? Color.accent : .secondary)
            VStack(alignment: .leading, spacing: 1) {
                Text(item.title)
                    .font(.footnote.weight(.semibold))
                    .strikethrough(ticked)
                    .lineLimit(2)
                if let due = ReminderWidgetText.due(item, now: .now) {
                    Text(due)
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
            }
        }
        .accessibilityAddTraits(.isButton)
    }
}

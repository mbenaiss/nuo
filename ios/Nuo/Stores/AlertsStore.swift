import Foundation
import Observation

/// The gateway's notification history: what a notification said and where it led, kept after it left the screen.
@MainActor
@Observable
final class AlertsStore {
    static let shared = AlertsStore()

    private(set) var items: [AlertItem] = []
    private(set) var loadError: String?

    var unreadCount: Int { items.count { $0.readAt == nil } }
    var readCount: Int { items.count - unreadCount }

    @ObservationIgnored private var api: (any NuoAPI)?
    @ObservationIgnored private var listener: Task<Void, Never>?
    /// A notification tapped before the app was paired or unlocked: opened once the gateway is reachable.
    @ObservationIgnored private var pendingOpen: String?

    private init() {}

    func attach(api: any NuoAPI, transport: any LiveTransport) {
        self.api = api
        listener?.cancel()
        let events = transport.events()
        listener = Task { [weak self] in
            for await event in events {
                if case let .alert(alert) = event { self?.insert(alert) }
            }
        }
        if let id = pendingOpen {
            pendingOpen = nil
            Task { NotificationRouter.open(await open(id: id)) }
        }
    }

    /// Where `alert` leads: the conversation that holds it, opened by the gateway on the first tap when it came from
    /// no conversation, so the user can read it and answer. `botId`: the bot to open it with, else the gateway's pick.
    func open(_ alert: AlertItem, botId: String? = nil) async -> NotificationDestination {
        guard alert.opensInConversation, let api else { return NotificationDestination(alert.destination) }
        do {
            let opened = try await api.openAlert(id: alert.id, botId: botId)
            insert(opened)
            return NotificationDestination(opened.destination)
        } catch {
            return NotificationDestination(alert.destination)
        }
    }

    /// The tap on a push that led to no conversation: the alert is read, as when tapped in the list.
    func open(id: String) async -> NotificationDestination {
        guard let api else {
            pendingOpen = id
            return .home
        }
        await markRead(ids: [id])
        if let alert = items.first(where: { $0.id == id }) { return await open(alert) }
        guard let opened = try? await api.openAlert(id: id, botId: nil) else { return .home }
        insert(opened)
        return NotificationDestination(opened.destination)
    }

    func load() async {
        guard let api else { return }
        do {
            items = try await api.alerts()
            loadError = nil
        } catch {
            loadError = error.localizedDescription
        }
    }

    func markRead(ids: [String]? = nil) async {
        let now = Date()
        let targets = Set(ids ?? items.filter { $0.readAt == nil }.map(\.id))
        guard !targets.isEmpty else { return }
        for index in items.indices where targets.contains(items[index].id) && items[index].readAt == nil {
            items[index].readAt = now
        }
        try? await api?.markAlertsRead(ids: ids)
    }

    func delete(id: String) async {
        items.removeAll { $0.id == id }
        try? await api?.deleteAlert(id: id)
    }

    /// `readOnly`: only the alerts already read, so the unread ones stay.
    func deleteAll(readOnly: Bool) async {
        items = readOnly ? items.unread : []
        try? await api?.deleteAlerts(readOnly: readOnly)
    }

    /// A new alert goes on top; one already listed (now opened in a conversation) keeps its place.
    func insert(_ alert: AlertItem) {
        if let index = items.firstIndex(where: { $0.id == alert.id }) {
            items[index] = alert
        } else {
            items.insert(alert, at: 0)
        }
    }
}

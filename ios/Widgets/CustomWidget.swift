import AppIntents
import SwiftUI
import WidgetKit

// The Home Screen widgets the bots make with `widget_save` (gateway/src/widgets): the user adds « My widget » and
// picks one of them by its title; the gateway sends its layout with the data filled in, drawn by CustomWidgetViews.

/// One widget as `GET /api/home-widgets/:id` gives it.
struct CustomWidgetSpec: Codable, Hashable, Sendable {
    var id: String
    var title: String
    var description: String?
    var botId: String?
    var tint: String?
    var background: [String]?
    var link: String?
    var blocks: [CustomWidgetBlock]
    var small: [CustomWidgetBlock]?
    var large: [CustomWidgetBlock]?
    var lock: [CustomWidgetBlock]?
    var refreshed: Bool?

    func blocks(for family: WidgetFamily) -> [CustomWidgetBlock] {
        switch family {
        case .systemSmall: small ?? blocks
        case .systemLarge, .systemExtraLarge: large ?? blocks
        case .accessoryRectangular: lock ?? small ?? blocks
        default: blocks
        }
    }
}

struct CustomWidgetBlock: Codable, Hashable, Sendable {
    var type: String
    var text: String?
    var style: String?
    var color: String?
    var align: String?
    var lines: Int?
    var symbol: String?
    var label: String?
    var value: String?
    var unit: String?
    var caption: String?
    var items: [CustomWidgetItem]?
    var max: Int?
    var progress: Double?
    var to: Date?
    var format: String?
    var kind: String?
    var points: [CustomWidgetPoint]?
    var blocks: [CustomWidgetBlock]?
    var url: String?
    var error: String?
}

struct CustomWidgetItem: Codable, Hashable, Sendable {
    var title: String
    var subtitle: String?
    var value: String?
    var symbol: String?
    var color: String?
    var done: Bool?
}

struct CustomWidgetPoint: Codable, Hashable, Sendable {
    var x: String
    var y: Double
}

struct CustomWidgetSummary: Codable, Hashable, Sendable {
    var id: String
    var title: String
    var description: String?
}

enum CustomWidgetStatus: String, Codable, Sendable { case ready, offline, signedOut, missing, unchosen }

struct CustomWidgetEntry: TimelineEntry {
    let date: Date
    var status: CustomWidgetStatus
    var spec: CustomWidgetSpec?
}

// MARK: - Configuration

struct CustomWidgetEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Widget"
    static let defaultQuery = CustomWidgetEntityQuery()

    let id: String
    let title: String
    let summary: String?

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: LocalizedStringResource(stringLiteral: title), subtitle: summary.map { LocalizedStringResource(stringLiteral: $0) })
    }
}

struct CustomWidgetEntityQuery: EntityQuery {
    func entities(for identifiers: [CustomWidgetEntity.ID]) async throws -> [CustomWidgetEntity] {
        let all = try await suggestedEntities()
        // A widget deleted since stays chosen: the view then says it is gone.
        return identifiers.map { id in all.first { $0.id == id } ?? CustomWidgetEntity(id: id, title: id, summary: nil) }
    }

    func suggestedEntities() async throws -> [CustomWidgetEntity] {
        guard let gateway = WidgetGateway.current() else { return [] }
        let list: [CustomWidgetSummary] = (try? await gateway.get("/api/home-widgets")) ?? CustomWidgetLoader.cachedList()
        CustomWidgetLoader.saveList(list)
        return list.map { CustomWidgetEntity(id: $0.id, title: $0.title, summary: $0.description) }
    }

    func defaultResult() async -> CustomWidgetEntity? {
        try? await suggestedEntities().first
    }
}

struct SelectCustomWidgetIntent: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Choose a widget"
    static let description = IntentDescription("One of the widgets your bots made. Ask a bot to make one: « Make me a widget that shows… »")

    @Parameter(title: "Widget")
    var widget: CustomWidgetEntity?

    init() {}

    init(widget: CustomWidgetEntity?) {
        self.widget = widget
    }
}

// MARK: - Loading

enum CustomWidgetLoader {
    /// iOS spaces a widget's reloads as it likes; this is the most often one asks.
    static let refreshInterval: TimeInterval = 15 * 60

    static func load(id: String?) async -> CustomWidgetEntry {
        guard let id, !id.isEmpty else { return CustomWidgetEntry(date: .now, status: .unchosen) }
        guard let gateway = WidgetGateway.current() else { return CustomWidgetEntry(date: .now, status: .signedOut) }
        let path = "/api/home-widgets/\(id.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? id)"
        do {
            let spec: CustomWidgetSpec = try await gateway.get(path)
            WidgetCache.save(spec, as: "home-\(id)")
            return CustomWidgetEntry(date: .now, status: .ready, spec: spec)
        } catch WidgetGateway.Failure.unauthorized {
            return CustomWidgetEntry(date: .now, status: .signedOut)
        } catch WidgetGateway.Failure.status(404) {
            return CustomWidgetEntry(date: .now, status: .missing)
        } catch {
            return CustomWidgetEntry(date: .now, status: .offline, spec: WidgetCache.load(CustomWidgetSpec.self, name: "home-\(id)"))
        }
    }

    /// Countdowns tick by themselves; the next reload brings the bot's and the data's changes.
    static func timeline(_ entry: CustomWidgetEntry) -> Timeline<CustomWidgetEntry> {
        Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(refreshInterval)))
    }

    static func saveList(_ list: [CustomWidgetSummary]) { WidgetCache.save(list, as: "home-list") }
    static func cachedList() -> [CustomWidgetSummary] { WidgetCache.load([CustomWidgetSummary].self, name: "home-list") ?? [] }
}

struct CustomWidgetProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> CustomWidgetEntry {
        CustomWidgetEntry(date: .now, status: .ready, spec: .demo)
    }

    func snapshot(for configuration: SelectCustomWidgetIntent, in context: Context) async -> CustomWidgetEntry {
        if context.isPreview, configuration.widget == nil { return CustomWidgetEntry(date: .now, status: .ready, spec: .demo) }
        return await CustomWidgetLoader.load(id: configuration.widget?.id)
    }

    func timeline(for configuration: SelectCustomWidgetIntent, in context: Context) async -> Timeline<CustomWidgetEntry> {
        CustomWidgetLoader.timeline(await CustomWidgetLoader.load(id: configuration.widget?.id))
    }
}

// MARK: - Widget

struct CustomWidget: Widget {
    nonisolated static let kind = AppIdentity.scoped("custom")

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: Self.kind, intent: SelectCustomWidgetIntent.self, provider: CustomWidgetProvider()) { entry in
            CustomWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("My widget")
        .description("A widget a bot made for you. Ask one: « Make me a widget that shows… », then choose it here.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    }
}

extension CustomWidgetSpec {
    /// What the widget gallery shows before any bot made one.
    static let demo = CustomWidgetSpec(
        id: "demo",
        title: "Launch",
        tint: "#FF6A2B",
        blocks: [
            CustomWidgetBlock(type: "header", text: "Launch day", symbol: "sparkles"),
            CustomWidgetBlock(type: "countdown", label: "Goes live", to: .now.addingTimeInterval(3 * 86400 + 4 * 3600), format: "relative"),
            CustomWidgetBlock(type: "progress", label: "Tasks done", progress: 0.7),
            CustomWidgetBlock(type: "list", items: [
                CustomWidgetItem(title: "Press kit", done: true),
                CustomWidgetItem(title: "App Store screenshots", done: false),
            ], max: 2),
        ]
    )
}

#if DEBUG
extension CustomWidgetSpec {
    /// Rings side by side, one alone, and one beside its label on the Lock Screen.
    static let ringsDemo = CustomWidgetSpec(
        id: "rings",
        title: "Recovery",
        blocks: [
            CustomWidgetBlock(type: "header", text: "This morning", symbol: "heart.fill"),
            CustomWidgetBlock(type: "row", blocks: [
                CustomWidgetBlock(type: "ring", color: "green", label: "Recovery", progress: 0.78),
                CustomWidgetBlock(type: "ring", text: "7h12", color: "purple", label: "Sleep", progress: 0.9),
                CustomWidgetBlock(type: "ring", text: "12.4", color: "blue", label: "Strain", progress: 0.59),
            ]),
        ],
        small: [
            CustomWidgetBlock(type: "header", text: "Recovery"),
            CustomWidgetBlock(type: "ring", color: "yellow", symbol: "heart.fill", caption: "HRV 62 ms", progress: 0.52),
        ],
        lock: [CustomWidgetBlock(type: "ring", label: "Recovery", caption: "HRV 62 ms", progress: 0.78)]
    )

    /// Nested rings: named in a legend, or with their values in the middle on the small size.
    static let nestedRingsDemo = CustomWidgetSpec(
        id: "nested-rings",
        title: "Recovery and strain",
        blocks: [
            CustomWidgetBlock(type: "header", text: "Today", symbol: "heart.fill"),
            CustomWidgetBlock(type: "ring", text: "12.4", color: "blue", label: "Strain", progress: 0.59, blocks: [
                CustomWidgetBlock(type: "ring", color: "green", label: "Recovery", progress: 0.78),
            ]),
        ],
        small: [
            CustomWidgetBlock(type: "ring", text: "12.4", color: "blue", progress: 0.59, blocks: [
                CustomWidgetBlock(type: "ring", color: "green", progress: 0.78),
            ]),
        ],
        large: [
            CustomWidgetBlock(type: "header", text: "Today", symbol: "heart.fill"),
            CustomWidgetBlock(type: "ring", text: "12.4", color: "blue", label: "Strain", progress: 0.59, blocks: [
                CustomWidgetBlock(type: "ring", color: "green", label: "Recovery", progress: 0.78),
                CustomWidgetBlock(type: "ring", text: "7h12", color: "purple", label: "Sleep", progress: 0.9),
            ]),
            CustomWidgetBlock(type: "text", text: "A good day to train.", style: "caption"),
        ],
        lock: [
            CustomWidgetBlock(type: "ring", text: "12.4", label: "Strain", progress: 0.59, blocks: [
                CustomWidgetBlock(type: "ring", label: "Recovery", progress: 0.78),
            ]),
        ]
    )
}

#Preview("Rings", as: .systemMedium) {
    CustomWidget()
} timeline: {
    CustomWidgetEntry(date: .now, status: .ready, spec: .ringsDemo)
}

#Preview("Rings, small", as: .systemSmall) {
    CustomWidget()
} timeline: {
    CustomWidgetEntry(date: .now, status: .ready, spec: .ringsDemo)
}

#Preview("Rings, Lock Screen", as: .accessoryRectangular) {
    CustomWidget()
} timeline: {
    CustomWidgetEntry(date: .now, status: .ready, spec: .ringsDemo)
}

#Preview("Nested rings", as: .systemMedium) {
    CustomWidget()
} timeline: {
    CustomWidgetEntry(date: .now, status: .ready, spec: .nestedRingsDemo)
}

#Preview("Nested rings, small", as: .systemSmall) {
    CustomWidget()
} timeline: {
    CustomWidgetEntry(date: .now, status: .ready, spec: .nestedRingsDemo)
}

#Preview("Nested rings, large", as: .systemLarge) {
    CustomWidget()
} timeline: {
    CustomWidgetEntry(date: .now, status: .ready, spec: .nestedRingsDemo)
}

#Preview("Nested rings, Lock Screen", as: .accessoryRectangular) {
    CustomWidget()
} timeline: {
    CustomWidgetEntry(date: .now, status: .ready, spec: .nestedRingsDemo)
}
#endif

#Preview("My widget", as: .systemMedium) {
    CustomWidget()
} timeline: {
    CustomWidgetEntry(date: .now, status: .ready, spec: .demo)
}

#Preview("My widget, small", as: .systemSmall) {
    CustomWidget()
} timeline: {
    CustomWidgetEntry(date: .now, status: .ready, spec: .demo)
}

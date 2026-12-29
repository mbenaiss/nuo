import SwiftUI
import WidgetKit

// The Home Screen widgets the bots make with `widget_save` (gateway/src/widgets): the user adds « My widget » and
// picks one of them by its title; the gateway sends its layout with the data filled in, drawn by CustomWidgetViews
// and CustomWidgetForms; CustomWidgetSpec reads it.

// MARK: - Widget

struct CustomWidget: Widget {
    nonisolated static let kind = AppIdentity.scoped("custom")

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: Self.kind, intent: SelectCustomWidgetIntent.self, provider: CustomWidgetProvider()) { entry in
            CustomWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("My widget")
        .description("A widget a bot made for you. Ask one: « Make me a widget that shows… », then choose it here.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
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

#if NUO_WATCH_WIDGETS
import SwiftUI
import WidgetKit

/// A widget a bot made (`widget_save`), on a watch face or in the Smart Stack: its round, one-line and rectangular
/// layouts, drawn by the same views as on the iPhone (ios/Widgets/CustomWidget*.swift).
struct CustomComplication: Widget {
    nonisolated static let kind = AppIdentity.local(.watchCustomKind)

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: Self.kind, intent: SelectCustomWidgetIntent.self, provider: CustomWidgetProvider()) { entry in
            CustomWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("My widget")
        .description("A widget a bot made for you. Ask one: « Make me a widget that shows… », then choose it here.")
        .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryCorner, .accessoryInline])
    }
}
#endif

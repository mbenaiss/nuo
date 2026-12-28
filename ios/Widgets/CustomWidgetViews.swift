import Charts
import SwiftUI
import WidgetKit

/// Draws a widget a bot made (CustomWidget.swift): its blocks stacked top to bottom, in its colors.
struct CustomWidgetEntryView: View {
    @Environment(\.widgetFamily) private var family
    let entry: CustomWidgetEntry

    var body: some View {
        let lock = family == .accessoryRectangular
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .containerBackground(for: .widget) {
                if lock {
                    Color.clear
                } else if let colors = entry.spec?.background?.compactMap(CustomWidgetStyle.hex), colors.count > 1 {
                    LinearGradient(colors: colors, startPoint: .top, endPoint: .bottom)
                } else if let color = entry.spec?.background?.first.flatMap(CustomWidgetStyle.hex) {
                    color
                } else {
                    WPalette.card
                }
            }
    }

    @ViewBuilder private var content: some View {
        switch entry.status {
        case .signedOut:
            WidgetSignedOutView(compact: family == .systemSmall)
        case .unchosen:
            CustomWidgetNotice(symbol: "square.dashed", title: "Choose a widget", detail: "Touch and hold, Edit Widget, then pick one your bots made.")
        case .missing:
            CustomWidgetNotice(symbol: "trash", title: "This widget was deleted", detail: "Remove it, or ask a bot to make it again.")
        case .ready, .offline:
            if let spec = entry.spec {
                CustomWidgetLayout(spec: spec, family: family, offline: entry.status == .offline)
            } else {
                CustomWidgetNotice(symbol: "wifi.slash", title: "Gateway unreachable", detail: "The widget shows up once Nuo reaches your gateway.")
            }
        }
    }
}

private struct CustomWidgetNotice: View {
    @Environment(\.widgetFamily) private var family
    let symbol: String
    let title: LocalizedStringResource
    let detail: LocalizedStringResource

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Image(systemName: symbol).font(.title3).foregroundStyle(WPalette.accent)
            Spacer(minLength: 0)
            Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(WPalette.ink)
            if family != .systemSmall, family != .accessoryRectangular {
                Text(detail).font(.caption).foregroundStyle(WPalette.text2)
            }
        }
    }
}

/// The colors a layout is drawn with: light text on a dark background the bot chose, Nuo's ink otherwise.
struct CustomWidgetStyle {
    var family: WidgetFamily
    var tint: Color
    var ink: Color
    var secondary: Color

    var lock: Bool { family == .accessoryRectangular }
    var small: Bool { family == .systemSmall }
    var large: Bool { family == .systemLarge || family == .systemExtraLarge }
    /// Rings take the height left over: spacers then get what the rings leave, instead of half of it.
    var hasRing: Bool

    init(spec: CustomWidgetSpec, family: WidgetFamily) {
        self.family = family
        hasRing = spec.blocks(for: family).contains { $0.type == "ring" || $0.blocks?.contains { $0.type == "ring" } == true }
        let dark = spec.background?.first.flatMap(Self.luminance).map { $0 < 0.5 } ?? false
        ink = family == .accessoryRectangular ? .primary : dark ? .white : WPalette.ink
        secondary = family == .accessoryRectangular ? .secondary : dark ? .white.opacity(0.72) : WPalette.text2
        tint = spec.tint.flatMap { Self.hex($0) } ?? (dark ? WPalette.accent2 : WPalette.accent)
    }

    func color(_ name: String?, default fallback: Color? = nil) -> Color {
        if lock { return fallback ?? ink }
        switch name {
        case nil: return fallback ?? ink
        case "accent": return tint
        case "primary": return ink
        case "secondary": return secondary
        case "green": return .green
        case "red": return .red
        case "orange": return .orange
        case "yellow": return .yellow
        case "blue": return .blue
        case "purple": return .purple
        case "pink": return .pink
        case "teal": return .teal
        case "gray": return .gray
        case let .some(hex): return Self.hex(hex) ?? fallback ?? ink
        }
    }

    static func hex(_ text: String) -> Color? {
        guard let value = rgb(text) else { return nil }
        return WPalette.rgb(value)
    }

    static func luminance(_ text: String) -> Double? {
        guard let value = rgb(text) else { return nil }
        let r = Double((value >> 16) & 0xFF) / 255, g = Double((value >> 8) & 0xFF) / 255, b = Double(value & 0xFF) / 255
        return 0.299 * r + 0.587 * g + 0.114 * b
    }

    private static func rgb(_ text: String) -> UInt32? {
        var text = text.trimmingCharacters(in: .whitespaces)
        if text.hasPrefix("#") { text.removeFirst() }
        guard text.count == 6 else { return nil }
        return UInt32(text, radix: 16)
    }

    /// `nuo://` links the bots write open the app whatever its scheme.
    static func url(_ text: String?) -> URL? {
        guard let text, var components = URLComponents(string: text) else { return nil }
        if components.scheme?.lowercased() == "nuo" { components.scheme = AppIdentity.urlScheme }
        return components.url
    }
}

struct CustomWidgetLayout: View {
    let spec: CustomWidgetSpec
    let family: WidgetFamily
    var offline = false

    var body: some View {
        let style = CustomWidgetStyle(spec: spec, family: family)
        let blocks = spec.blocks(for: family)
        VStack(alignment: .leading, spacing: style.lock ? 1 : style.small ? 6 : 8) {
            ForEach(Array(blocks.enumerated()), id: \.offset) { _, block in
                CustomWidgetBlockView(block: block, style: style)
            }
            if offline, !style.lock {
                Spacer(minLength: 0)
                Label("Offline", systemImage: "wifi.slash").font(.caption2).foregroundStyle(style.secondary)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetURL(CustomWidgetStyle.url(spec.link) ?? URL(string: "\(AppIdentity.urlScheme)://"))
    }
}

struct CustomWidgetBlockView: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle
    var inRow = false

    var body: some View {
        if let error = block.error, !hasValues {
            Label(error, systemImage: "exclamationmark.triangle")
                .font(.caption2)
                .foregroundStyle(style.lock ? style.secondary : .red)
                .lineLimit(2)
        } else {
            content
        }
    }

    private var hasValues: Bool {
        block.text != nil || block.value != nil || block.items != nil || block.progress != nil || block.to != nil || block.points != nil
    }

    @ViewBuilder private var content: some View {
        switch block.type {
        case "header": header
        case "text": text
        case "metric": metric
        case "list": list
        case "progress": progress
        case "ring": ring
        case "countdown": countdown
        case "chart": chart
        case "row": row
        case "button": button
        case "divider":
            Rectangle().fill(style.secondary.opacity(0.35)).frame(height: 0.5)
        case "spacer":
            Spacer(minLength: 0).layoutPriority(style.hasRing ? -1 : 0)
        default:
            EmptyView()
        }
    }

    private var header: some View {
        HStack(spacing: 5) {
            if let symbol = block.symbol { Image(systemName: symbol) }
            if let text = block.text { Text(text).lineLimit(1) }
        }
        .font(style.lock ? .caption.weight(.semibold) : .caption.weight(.bold))
        .foregroundStyle(style.color(block.color, default: style.tint))
        .widgetAccentable()
    }

    private var text: some View {
        Text(block.text ?? "")
            .font(font(block.style))
            .foregroundStyle(style.color(block.color, default: block.style == "caption" ? style.secondary : style.ink))
            .multilineTextAlignment(alignment)
            .lineLimit(block.lines ?? (style.lock ? 2 : style.small ? 3 : 4))
            .frame(maxWidth: .infinity, alignment: frameAlignment)
            .minimumScaleFactor(0.8)
    }

    private func font(_ name: String?) -> Font {
        if style.lock { return name == "title" || name == "big" || name == "headline" ? .headline : .caption }
        switch name {
        case "title": return style.small ? .headline : .title3.weight(.bold)
        case "headline": return .headline
        case "caption": return .caption
        case "big": return .system(size: style.small ? 30 : 36, weight: .bold, design: .rounded)
        default: return style.small ? .footnote : .subheadline
        }
    }

    private var alignment: TextAlignment {
        switch block.align {
        case "center": .center
        case "trailing": .trailing
        default: .leading
        }
    }

    private var frameAlignment: Alignment {
        switch block.align {
        case "center": .center
        case "trailing": .trailing
        default: .leading
        }
    }

    private var metric: some View {
        VStack(alignment: .leading, spacing: 1) {
            if let label = block.label {
                Text(label).font(.caption).foregroundStyle(style.secondary).lineLimit(1)
            }
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text(block.value ?? "–")
                    .font(.system(size: style.lock ? 20 : style.small ? 28 : 32, weight: .bold, design: .rounded).monospacedDigit())
                    .foregroundStyle(style.color(block.color, default: style.ink))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                if let unit = block.unit {
                    Text(unit).font(.subheadline.weight(.semibold)).foregroundStyle(style.secondary)
                }
            }
            if let caption = block.caption, !style.lock {
                Text(caption).font(.caption2).foregroundStyle(style.secondary).lineLimit(2)
            }
        }
    }

    private var list: some View {
        let limit = block.max ?? (style.lock ? 2 : style.small ? 3 : style.large ? 8 : 4)
        let items = Array((block.items ?? []).prefix(limit))
        return VStack(alignment: .leading, spacing: style.lock ? 0 : style.small ? 4 : 6) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                HStack(spacing: 7) {
                    if let done = item.done {
                        Image(systemName: done ? "checkmark.circle.fill" : "circle")
                            .foregroundStyle(done ? style.color(item.color, default: style.tint) : style.secondary)
                    } else if let symbol = item.symbol {
                        Image(systemName: symbol)
                            .foregroundStyle(style.color(item.color, default: style.tint))
                            .frame(width: 18)
                    }
                    VStack(alignment: .leading, spacing: 0) {
                        Text(item.title)
                            .font(style.lock || style.small ? .caption : .subheadline)
                            .foregroundStyle(item.done == true ? style.secondary : style.ink)
                            .strikethrough(item.done == true)
                            .lineLimit(1)
                        if let subtitle = item.subtitle, !style.lock {
                            Text(subtitle).font(.caption2).foregroundStyle(style.secondary).lineLimit(1)
                        }
                    }
                    Spacer(minLength: 4)
                    if let value = item.value {
                        Text(value)
                            .font((style.lock || style.small ? Font.caption : .subheadline).weight(.semibold).monospacedDigit())
                            .foregroundStyle(style.color(item.color, default: style.ink))
                            .lineLimit(1)
                    }
                }
            }
            if items.isEmpty {
                Text("Nothing for now").font(.caption).foregroundStyle(style.secondary)
            }
        }
    }

    private var progress: some View {
        let value = min(max(block.progress ?? 0, 0), 1)
        return VStack(alignment: .leading, spacing: 4) {
            HStack {
                if let label = block.label {
                    Text(label).font(.caption).foregroundStyle(style.secondary).lineLimit(1)
                }
                Spacer(minLength: 4)
                Text(value, format: .percent.precision(.fractionLength(0)))
                    .font(.caption.weight(.semibold).monospacedDigit())
                    .foregroundStyle(style.ink)
            }
            ProgressView(value: value)
                .tint(style.color(block.color, default: style.tint))
            if let caption = block.caption, !style.lock {
                Text(caption).font(.caption2).foregroundStyle(style.secondary).lineLimit(1)
            }
        }
    }

    /// The label goes under the ring, or beside it on the Lock Screen, where the height is short.
    @ViewBuilder private var ring: some View {
        let beside = style.lock && !inRow
        let layout = beside ? AnyLayout(HStackLayout(spacing: 8)) : AnyLayout(VStackLayout(spacing: style.lock ? 1 : 4))
        layout {
            CustomWidgetRing(
                value: block.progress ?? 0,
                text: block.text,
                symbol: block.symbol,
                color: style.color(block.color, default: style.tint),
                ink: style.ink
            )
            .frame(maxWidth: ringSize, maxHeight: ringSize)
            if block.label != nil || (block.caption != nil && (beside || !style.lock)) {
                VStack(alignment: beside ? .leading : .center, spacing: 0) {
                    if let label = block.label {
                        Text(label)
                            .font(style.lock && !beside ? .caption2 : .caption.weight(.medium))
                            .foregroundStyle(beside ? style.ink : style.secondary)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    }
                    if let caption = block.caption, beside || !style.lock {
                        Text(caption).font(.caption2).foregroundStyle(style.secondary).lineLimit(1).minimumScaleFactor(0.7)
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: block.align == nil ? (beside ? .leading : .center) : frameAlignment)
        .accessibilityElement(children: .combine)
    }

    private var ringSize: CGFloat { style.lock ? 56 : style.large ? 140 : 110 }

    @ViewBuilder private var countdown: some View {
        if let to = block.to {
            VStack(alignment: .leading, spacing: 1) {
                if let label = block.label {
                    Text(label).font(.caption).foregroundStyle(style.secondary).lineLimit(1)
                }
                Group {
                    switch block.format {
                    case "timer": Text(to, style: .timer)
                    case "date": Text(to, format: .dateTime.weekday(.abbreviated).day().month(.abbreviated).hour().minute())
                    default: Text(to, style: .relative)
                    }
                }
                .font(.system(size: style.lock ? 18 : style.small ? 22 : 26, weight: .bold, design: .rounded).monospacedDigit())
                .foregroundStyle(style.color(block.color, default: style.ink))
                .lineLimit(1)
                .minimumScaleFactor(0.5)
            }
        }
    }

    @ViewBuilder private var chart: some View {
        let points = block.points ?? []
        let color = style.color(block.color, default: style.tint)
        VStack(alignment: .leading, spacing: 2) {
            if let label = block.label {
                Text(label).font(.caption).foregroundStyle(style.secondary).lineLimit(1)
            }
            Chart(Array(points.enumerated()), id: \.offset) { index, point in
                if block.kind == "bar" {
                    BarMark(x: .value("x", point.x.isEmpty ? "\(index)" : point.x), y: .value("y", point.y))
                        .foregroundStyle(color)
                        .cornerRadius(2)
                } else {
                    LineMark(x: .value("x", index), y: .value("y", point.y))
                        .foregroundStyle(color)
                        .interpolationMethod(.catmullRom)
                    AreaMark(x: .value("x", index), y: .value("y", point.y))
                        .foregroundStyle(LinearGradient(colors: [color.opacity(0.3), color.opacity(0)], startPoint: .top, endPoint: .bottom))
                        .interpolationMethod(.catmullRom)
                }
            }
            .chartXAxis(.hidden)
            .chartYAxis(.hidden)
            .frame(minHeight: style.lock ? 20 : 36, maxHeight: style.large ? 120 : 70)
        }
    }

    private var row: some View {
        let children = block.blocks ?? []
        let rings = children.filter { $0.type == "ring" }.count
        // A figure or a list beside a ring faces its middle.
        return HStack(alignment: rings > 0 && rings < children.count ? .center : .top, spacing: style.small ? 8 : 12) {
            ForEach(Array(children.enumerated()), id: \.offset) { _, child in
                CustomWidgetBlockView(block: child, style: style, inRow: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    @ViewBuilder private var button: some View {
        if let url = CustomWidgetStyle.url(block.url), !style.lock {
            Link(destination: url) {
                Label(block.text ?? "", systemImage: block.symbol ?? "arrow.up.right")
                    .font(.caption.weight(.semibold))
                    .lineLimit(1)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .foregroundStyle(style.color(block.color, default: style.tint))
                    .background(style.color(block.color, default: style.tint).opacity(0.16), in: Capsule())
            }
        }
    }
}

/// A progress ring as large as the place it is given, its text (the percentage by default) in the middle.
private struct CustomWidgetRing: View {
    let value: Double
    let text: String?
    let symbol: String?
    let color: Color
    let ink: Color

    var body: some View {
        let share = min(max(value, 0), 1)
        GeometryReader { geometry in
            let side = min(geometry.size.width, geometry.size.height)
            let line = max(3, side * 0.11)
            ZStack {
                Circle()
                    .stroke(color.opacity(0.22), lineWidth: line)
                    .padding(line / 2)
                Circle()
                    .trim(from: 0, to: share)
                    .stroke(color, style: StrokeStyle(lineWidth: line, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .padding(line / 2)
                    .widgetAccentable()
                VStack(spacing: 0) {
                    if let symbol {
                        Image(systemName: symbol)
                            .font(.system(size: side * 0.17, weight: .semibold))
                            .foregroundStyle(color)
                            .accessibilityHidden(true)
                    }
                    Group {
                        if let text {
                            Text(text)
                        } else {
                            Text(share, format: .percent.precision(.fractionLength(0)))
                        }
                    }
                    .font(.system(size: side * 0.27, weight: .bold, design: .rounded).monospacedDigit())
                    .foregroundStyle(ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.4)
                }
                .padding(.horizontal, line * 1.5)
            }
            .frame(width: side, height: side)
        }
        .aspectRatio(1, contentMode: .fit)
    }
}

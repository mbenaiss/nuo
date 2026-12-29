import AppIntents
import Charts
import SwiftUI
import WidgetKit

#if os(watchOS)
/// The iPhone's palette (Shared/WidgetViews.swift) is made of light and dark pairs: the watch is always dark.
enum WPalette {
    static let card = Color.black
    static let ink = Color.primary
    static let text2 = Color.secondary
    static let accent = rgb(0xFF6A2B)
    static let accent2 = rgb(0xFFB36B)

    static func rgb(_ hex: UInt32) -> Color {
        Color(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
}
#endif

/// Draws a widget a bot made (CustomWidgetSpec.swift): its blocks stacked top to bottom, in its colors.
struct CustomWidgetEntryView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var renderingMode
    let entry: CustomWidgetEntry

    var body: some View {
        let accessory = CustomWidgetSize(family).isAccessory
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: accessory ? .center : .topLeading)
            .containerBackground(for: .widget) {
                #if os(watchOS)
                Rectangle().fill(.fill.tertiary)
                #else
                if accessory {
                    Color.clear
                } else if let colors = entry.spec?.background?.compactMap(CustomWidgetStyle.hex), colors.count > 1 {
                    LinearGradient(colors: colors, startPoint: .top, endPoint: .bottom)
                } else if let color = entry.spec?.background?.first.flatMap(CustomWidgetStyle.hex) {
                    color
                } else {
                    WPalette.card
                }
                #endif
            }
    }

    @ViewBuilder private var content: some View {
        switch entry.status {
        case .signedOut:
            #if os(watchOS)
            CustomWidgetNotice(symbol: "iphone", title: "Open Nuo to sign in", detail: "Open Nuo to sign in")
            #else
            if CustomWidgetSize(family).isAccessory {
                CustomWidgetNotice(symbol: "iphone", title: "Open Nuo to sign in", detail: "Open Nuo to sign in")
            } else {
                WidgetSignedOutView(compact: family == .systemSmall)
            }
            #endif
        case .unchosen:
            CustomWidgetNotice(symbol: "square.dashed", title: "Choose a widget", detail: "Touch and hold, Edit Widget, then pick one your bots made.")
        case .missing:
            CustomWidgetNotice(symbol: "trash", title: "This widget was deleted", detail: "Remove it, or ask a bot to make it again.")
        case .ready, .offline:
            if let spec = entry.spec {
                CustomWidgetLayout(spec: spec, family: family, offline: entry.status == .offline, renderingMode: renderingMode, now: entry.date)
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
        let size = CustomWidgetSize(family)
        switch size {
        case .circle, .corner:
            Image(systemName: symbol).font(.title3).accessibilityLabel(Text(title))
        case .inline:
            Text(title)
        default:
            VStack(alignment: .leading, spacing: 6) {
                Image(systemName: symbol).font(.title3).foregroundStyle(WPalette.accent)
                Spacer(minLength: 0)
                Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(WPalette.ink)
                if size != .small, size != .lock {
                    Text(detail).font(.caption).foregroundStyle(WPalette.text2)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// The colors a layout is drawn with: light text on a dark background the bot chose, Nuo's ink otherwise.
struct CustomWidgetStyle {
    let size: CustomWidgetSize
    var tint: Color
    var ink: Color
    var secondary: Color
    /// The iPhone's Lock Screen draws everything in one color.
    let mono: Bool
    /// The system replaces the colors (Lock Screen, tinted Home Screen, most watch faces): shades tell things apart.
    let flat: Bool
    let now: Date
    /// What the layout is drawn on is light: a drawing's dark shapes are then the ones that stand out.
    let onLight: Bool
    /// The watch is black whatever background the bot chose: colors picked for a light one are lightened.
    let lifts: Bool
    /// Tighter spacing and smaller figures, for a layout that would not fit otherwise.
    var compact = false

    var lock: Bool { size == .lock }
    var small: Bool { size == .small }
    var large: Bool { size == .large || size == .extraLarge }

    /// The height a ring, a dial or a drawing asks for before it takes what is left: what a layout must have room for.
    var figure: CGFloat { lock ? 36 : small ? 64 : compact ? 50 : 66 }

    var spacing: CGFloat { lock ? (compact ? 1 : 3) : compact ? 4 : small ? 6 : 8 }

    init(spec: CustomWidgetSpec, size: CustomWidgetSize, renderingMode: WidgetRenderingMode = .fullColor, now: Date = .now) {
        self.size = size
        self.now = now
        #if os(watchOS)
        mono = false
        let dark = true
        lifts = spec.background?.first.flatMap(Self.luminance).map { $0 >= 0.5 } ?? true
        #else
        mono = size.isAccessory
        lifts = false
        let dark = spec.background?.first.flatMap(Self.luminance).map { $0 < 0.5 } ?? false
        #endif
        flat = mono || renderingMode != .fullColor
        onLight = !dark && spec.background != nil
        ink = size.isAccessory ? .primary : dark ? .white : WPalette.ink
        secondary = size.isAccessory ? .secondary : dark ? .white.opacity(0.72) : WPalette.text2
        tint = mono ? .primary : spec.tint.flatMap { [lifts] in Self.named($0) ?? Self.hex($0, lifted: lifts) } ?? (dark ? WPalette.accent2 : WPalette.accent)
    }

    /// The same, for what sits on a tile of its own color.
    func on(_ background: String?) -> CustomWidgetStyle {
        guard let background, !flat else { return self }
        var style = self
        let dark = Self.luminance(background).map { $0 < 0.6 } ?? !["yellow", "secondary"].contains(background)
        style.ink = dark ? .white : .black
        style.secondary = style.ink.opacity(0.72)
        return style
    }

    func color(_ name: String?, default fallback: Color? = nil) -> Color {
        if mono { return fallback ?? ink }
        return name.map { paint($0) } ?? fallback ?? ink
    }

    /// The color itself, on the Lock Screen too, where the system turns it into a shade: a drawing keeps its relief.
    func paint(_ name: String) -> Color {
        switch name {
        case "accent": tint
        case "primary": ink
        case "secondary": secondary
        default: Self.named(name) ?? Self.hex(name, lifted: lifts) ?? ink
        }
    }

    /// A color of a drawing. Where the system keeps only shades, what stands out from the background stays the brightest.
    func drawn(_ name: String) -> Color {
        guard flat, !["accent", "primary", "secondary"].contains(name) else { return paint(name) }
        let light = Self.luminance(name) ?? 0.6
        return ink.opacity(0.3 + 0.7 * (onLight ? 1 - light : light))
    }

    private static func named(_ name: String) -> Color? {
        switch name {
        case "green": .green
        case "red": .red
        case "orange": .orange
        case "yellow": .yellow
        case "blue": .blue
        case "purple": .purple
        case "pink": .pink
        case "teal": .teal
        case "gray": .gray
        default: nil
        }
    }

    /// One of several things shown together: its own color, else one of the series, and a shade where colors are lost.
    func series(_ name: String?, index: Int, count: Int, default fallback: Color? = nil) -> Color {
        var palette: [Color] = [.blue, .green, .orange, .purple, .pink, .teal, .yellow, .red]
        // The fallback is for the first one: the others must not look like it. Blue comes last, as bots often pick a blue of their own.
        if let fallback { palette = [fallback] + (palette.dropFirst() + [.blue]).filter { $0 != fallback } }
        let base = mono ? ink : name.map { paint($0) } ?? palette[index % palette.count]
        return flat && count > 1 ? base.opacity(1 - 0.75 * Double(index) / Double(count - 1 + (count == 2 ? 1 : 0))) : base
    }

    static func hex(_ text: String) -> Color? { hex(text, lifted: false) }

    private static func hex(_ text: String, lifted: Bool) -> Color? {
        guard let value = rgb(text) else { return nil }
        let color = WPalette.rgb(value)
        return lifted && (luminance(text) ?? 1) < 0.4 ? color.mix(with: .white, by: 0.5) : color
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

    static func weight(_ name: String?) -> Font.Weight? {
        switch name {
        case "light": .light
        case "regular": .regular
        case "medium": .medium
        case "semibold": .semibold
        case "bold": .bold
        case "black": .black
        default: nil
        }
    }

    static func design(_ name: String?) -> Font.Design? {
        switch name {
        case "rounded": .rounded
        case "serif": .serif
        case "mono": .monospaced
        default: nil
        }
    }

    static func horizontal(_ align: String?) -> HorizontalAlignment {
        align == "center" ? .center : align == "trailing" ? .trailing : .leading
    }

    static func frame(_ align: String?, default fallback: Alignment = .leading) -> Alignment {
        switch align {
        case "leading": .leading
        case "center": .center
        case "trailing": .trailing
        default: fallback
        }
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
    var renderingMode: WidgetRenderingMode = .fullColor
    var now: Date = .now
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        let size = CustomWidgetSize(family)
        let style = CustomWidgetStyle(spec: spec, size: size, renderingMode: renderingMode, now: now)
        let blocks = spec.blocks(for: size)
        Group {
            switch size {
            case .circle, .inline, .corner:
                if let block = blocks.first {
                    CustomWidgetSpotView(block: block, style: style)
                }
            default:
                VStack(alignment: .leading, spacing: style.spacing) {
                    if size == .extraLarge, spec.extraLarge == nil, blocks.count > 2 {
                        // The large layout, on twice the width: in two columns, rather than stretched.
                        let half = (blocks.count + 1) / 2
                        HStack(alignment: .top, spacing: 24) {
                            CustomWidgetStack(blocks: Array(blocks.prefix(half)), style: style)
                            CustomWidgetStack(blocks: Array(blocks.dropFirst(half)), style: style)
                        }
                    } else {
                        CustomWidgetStack(blocks: blocks, style: style)
                    }
                    if offline, !style.lock {
                        Label("Offline", systemImage: "wifi.slash").font(.caption2).foregroundStyle(style.secondary)
                    }
                }
            }
        }
        .environment(\.colorScheme, scheme(style))
        .widgetURL(url)
    }

    /// The system's colors and Nuo's follow the background the bot chose, not the phone's light or dark mode.
    private func scheme(_ style: CustomWidgetStyle) -> ColorScheme {
        #if os(watchOS)
        colorScheme
        #else
        style.mono || spec.background == nil ? colorScheme : style.onLight ? .light : .dark
        #endif
    }

    private var url: URL? {
        #if os(watchOS)
        // The links the bots write open screens of the iPhone's app.
        WatchDeepLink.home
        #else
        CustomWidgetStyle.url(spec.link) ?? URL(string: "\(AppIdentity.urlScheme)://")
        #endif
    }
}

/// Blocks from top to bottom: as they are, tighter when they are too tall, and without the last ones when even that
/// does not fit, rather than cut through the middle of one.
struct CustomWidgetStack: View {
    let blocks: [CustomWidgetBlock]
    let style: CustomWidgetStyle

    var body: some View {
        var compact = style
        compact.compact = true
        return ViewThatFits(in: .vertical) {
            stack(blocks, style)
            stack(blocks, compact)
            ForEach(Array((1..<max(blocks.count, 1)).reversed()), id: \.self) { count in
                stack(Array(blocks.prefix(count)), compact)
            }
        }
        .frame(minWidth: 0, maxWidth: .infinity, minHeight: 0, maxHeight: .infinity, alignment: style.lock || (style.small && blocks.count == 1) ? .leading : .topLeading)
    }

    @ViewBuilder private func stack(_ blocks: [CustomWidgetBlock], _ style: CustomWidgetStyle) -> some View {
        if style.lock, blocks.count > 1, let first = blocks.first, first.type == "icon" {
            // The Lock Screen is short: a symbol stands beside the words, not above them.
            HStack(spacing: 8) {
                CustomWidgetBlockView(block: first, style: style, inRow: true)
                column(blocks.dropFirst().filter { $0.type != "spacer" }, style)
            }
        } else {
            column(blocks, style)
        }
    }

    private func column(_ blocks: [CustomWidgetBlock], _ style: CustomWidgetStyle) -> some View {
        VStack(alignment: .leading, spacing: style.spacing) {
            ForEach(Array(blocks.enumerated()), id: \.offset) { _, block in
                CustomWidgetBlockView(block: block, style: style)
            }
        }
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
                .foregroundStyle(style.mono ? style.secondary : .red)
                .lineLimit(2)
        } else {
            content
        }
    }

    private var hasValues: Bool {
        block.text != nil || block.value != nil || block.items != nil || block.progress != nil || block.to != nil || block.points != nil
            || block.amount != nil || block.parts != nil || block.cells != nil || block.spans != nil || block.symbol != nil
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
        case "chart": CustomWidgetChart(block: block, style: style)
        case "gauge": CustomWidgetGauge(block: block, style: style, inRow: inRow)
        case "split": CustomWidgetSplit(block: block, style: style, inRow: inRow)
        case "heatmap": CustomWidgetHeatmap(block: block, style: style)
        case "timeline": CustomWidgetTimeline(block: block, style: style)
        case "dots": CustomWidgetDots(block: block, style: style)
        case "chips": CustomWidgetChips(block: block, style: style)
        case "icon": icon
        case "drawing": CustomWidgetDrawing(block: block, style: style)
        case "row": row
        case "column": column(style)
        case "card": card
        case "button": button
        case "divider":
            Rectangle().fill(style.secondary.opacity(0.35)).frame(height: 0.5)
        case "spacer":
            // After all the others: a figure would shrink to leave it room.
            Spacer(minLength: 0).layoutPriority(-1)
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
            .italic(block.italic ?? false)
            .foregroundStyle(style.color(block.color, default: block.style == "caption" ? style.secondary : style.ink))
            .multilineTextAlignment(block.align == "center" ? .center : block.align == "trailing" ? .trailing : .leading)
            .lineLimit(block.lines ?? (style.lock ? 2 : style.small ? 3 : 4))
            .frame(maxWidth: .infinity, alignment: CustomWidgetStyle.frame(block.align))
            .minimumScaleFactor(block.size == nil ? 0.8 : 0.5)
            // Words shrink for want of width, never to leave height to a chart.
            .fixedSize(horizontal: false, vertical: true)
    }

    private func font(_ name: String?) -> Font {
        let weight = CustomWidgetStyle.weight(block.weight)
        let design = CustomWidgetStyle.design(block.font)
        if let size = block.size {
            return .system(size: style.lock ? min(size, 34) : size, weight: weight ?? .regular, design: design ?? .default)
        }
        guard weight != nil || design != nil else { return plainFont(name) }
        let base: (style: Font.TextStyle, weight: Font.Weight) = switch name {
        case "title": (style.lock || style.small ? .headline : .title3, .bold)
        case "headline": (.headline, .semibold)
        case "caption": (.caption, .regular)
        case "big": (style.lock ? .headline : style.small ? .title : .largeTitle, .bold)
        default: (style.lock ? .caption : style.small ? .footnote : .subheadline, .regular)
        }
        return .system(base.style, design: design ?? .default, weight: weight ?? base.weight)
    }

    private func plainFont(_ name: String?) -> Font {
        if style.lock { return name == "title" || name == "big" || name == "headline" ? .headline : .caption }
        switch name {
        case "title": return style.small ? .headline : .title3.weight(.bold)
        case "headline": return .headline
        case "caption": return style.compact ? .caption2 : .caption
        case "big": return .system(size: style.small ? 30 : 36, weight: .bold, design: .rounded)
        default: return style.small ? .footnote : .subheadline
        }
    }

    private var metric: some View {
        VStack(alignment: .leading, spacing: 1) {
            if block.label != nil || block.symbol != nil {
                HStack(spacing: 4) {
                    if let symbol = block.symbol { Image(systemName: symbol).foregroundStyle(style.color(block.color, default: style.tint)) }
                    if let label = block.label { Text(label).foregroundStyle(style.secondary).lineLimit(1) }
                }
                .font(.caption)
            }
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text(block.value ?? "–")
                    .font(.system(size: style.lock ? (style.compact ? 17 : 20) : style.small ? (style.compact ? 22 : 28) : style.compact ? 22 : 32, weight: .bold, design: .rounded).monospacedDigit())
                    .foregroundStyle(style.color(block.color, default: style.ink))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .fixedSize(horizontal: false, vertical: true)
                if let unit = block.unit {
                    Text(unit).font(.subheadline.weight(.semibold)).foregroundStyle(style.secondary)
                }
                if block.trend != nil || block.delta != nil { change }
            }
            if let caption = block.caption, !style.lock {
                Text(caption).font(.caption2).foregroundStyle(style.secondary).lineLimit(2)
            }
        }
    }

    /// « ↗ +4 »: which way the figure went.
    private var change: some View {
        HStack(spacing: 2) {
            switch block.trend {
            case "up": Image(systemName: "arrow.up.right")
            case "down": Image(systemName: "arrow.down.right")
            case "flat": Image(systemName: "arrow.right")
            default: EmptyView()
            }
            if let delta = block.delta { Text(delta).monospacedDigit() }
        }
        .font(.caption.weight(.semibold))
        .foregroundStyle(style.color(block.deltaColor, default: style.secondary))
        .lineLimit(1)
    }

    private var list: some View {
        let limit = block.max.map { Int($0) } ?? (style.lock ? 2 : style.small ? 3 : style.large ? 8 : 4)
        let items = Array((block.items ?? []).prefix(limit))
        return VStack(alignment: .leading, spacing: style.lock ? 0 : style.small || style.compact ? 4 : 6) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                HStack(spacing: 7) {
                    mark(item)
                    if let url = CustomWidgetStyle.url(item.url), !style.lock {
                        Link(destination: url) { row(item) }
                    } else {
                        row(item)
                    }
                }
            }
            if items.isEmpty {
                Text("Nothing for now").font(.caption).foregroundStyle(style.secondary)
            }
        }
    }

    /// What comes before a row: its symbol, or a circle, which ticks the reminder off when the row is one.
    @ViewBuilder private func mark(_ item: CustomWidgetItem) -> some View {
        #if os(iOS)
        if let reminder = item.reminder, item.done != true, !style.lock {
            Button(intent: CompleteReminderIntent(reminderId: reminder)) {
                Image(systemName: "circle")
                    .foregroundStyle(style.color(item.color, default: style.tint))
                    .contentShape(Rectangle().inset(by: -6))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Complete \(item.title)")
        } else {
            plainMark(item)
        }
        #else
        plainMark(item)
        #endif
    }

    @ViewBuilder private func plainMark(_ item: CustomWidgetItem) -> some View {
        if let done = item.done ?? (item.reminder == nil ? nil : false) {
            Image(systemName: done ? "checkmark.circle.fill" : "circle")
                .foregroundStyle(done ? style.color(item.color, default: style.tint) : style.secondary)
        } else if let symbol = item.symbol {
            Image(systemName: symbol)
                .foregroundStyle(style.color(item.color, default: style.tint))
                .frame(width: 18)
        }
    }

    private func row(_ item: CustomWidgetItem) -> some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                Text(item.title)
                    .font(style.lock || style.small ? .caption : style.compact ? .footnote : .subheadline)
                    .foregroundStyle(item.done == true ? style.secondary : style.ink)
                    .strikethrough(item.done == true)
                    .lineLimit(1)
                if let subtitle = item.subtitle, !style.lock, !style.compact {
                    Text(subtitle).font(.caption2).foregroundStyle(style.secondary).lineLimit(1)
                }
            }
            Spacer(minLength: 4)
            if let subtitle = item.subtitle, style.compact, !style.lock {
                Text(subtitle).font(.caption2).foregroundStyle(style.secondary).lineLimit(1).padding(.trailing, item.value == nil ? 0 : 6)
            }
            if let value = item.value {
                Text(value)
                    .font((style.lock || style.small ? Font.caption : .subheadline).weight(.semibold).monospacedDigit())
                    .foregroundStyle(style.color(item.color, default: style.ink))
                    .lineLimit(1)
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

    /// One ring, or several nested from the outside in. The labels go under it, or beside it where the height is short
    /// (Lock Screen) and where nested rings leave the width for it.
    @ViewBuilder private var ring: some View {
        let parts = CustomWidgetRingPart.parts(of: block, style: style)
        let nested = parts.count > 1
        let named = parts.contains { $0.label != nil }
        let beside = !inRow && (style.lock || (nested && named && !style.small))
        let layout = beside ? AnyLayout(HStackLayout(spacing: style.lock ? (nested ? 6 : 8) : 16)) : AnyLayout(VStackLayout(spacing: style.lock ? 1 : 4))
        let caption = beside || !style.lock ? block.caption : nil
        layout {
            // Nested, a labelled ring's value is in the legend: the middle is for the others.
            CustomWidgetRings(parts: parts, middle: nested ? parts.filter { $0.label == nil } : parts, symbol: block.symbol, ink: style.ink)
                .frame(maxWidth: ringSize(nested: nested), maxHeight: ringSize(nested: nested))
                // No wider than it is tall: it lines up with the title, and its legend stays close.
                .aspectRatio(1, contentMode: .fit)
                .frame(minHeight: style.figure * 0.6, idealHeight: style.figure)
            if named || caption != nil {
                VStack(alignment: beside ? .leading : .center, spacing: nested && beside && !style.lock ? 6 : 0) {
                    if nested {
                        ForEach(parts.filter { $0.label != nil }) { part in
                            CustomWidgetLegend(label: part.label ?? "", value: part.text, color: part.color, style: style, large: beside && !style.lock, crowded: parts.count > 2)
                        }
                    } else if let label = block.label {
                        Text(label)
                            .font(style.lock && !beside ? .caption2 : .caption.weight(.medium))
                            .foregroundStyle(beside ? style.ink : style.secondary)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    }
                    if let caption {
                        Text(caption).font(.caption2).foregroundStyle(style.secondary).lineLimit(1).minimumScaleFactor(0.7)
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: CustomWidgetStyle.frame(block.align, default: beside ? .leading : .center))
        .accessibilityElement(children: .combine)
    }

    private func ringSize(nested: Bool) -> CGFloat {
        // Two names and their values need the width more than the rings do.
        if style.lock { return nested ? 48 : 56 }
        if !nested { return style.size == .extraLarge ? 160 : style.large ? 140 : 110 }
        return style.large ? 224 : style.small ? 150 : 130
    }

    @ViewBuilder private var countdown: some View {
        if let to = block.to {
            let color = style.color(block.color, default: block.format == "bar" || block.format == "ring" ? style.tint : style.ink)
            if block.format == "bar" || block.format == "ring", let from = block.from, from < to {
                CustomWidgetLiveProgress(range: from...to, label: block.label, round: block.format == "ring", color: color, style: style)
            } else {
                VStack(alignment: .leading, spacing: 1) {
                    if let label = block.label {
                        Text(label).font(.caption).foregroundStyle(style.secondary).lineLimit(1)
                    }
                    CustomWidgetClock(to: to, format: block.format)
                        .font(.system(size: style.lock ? 18 : style.small ? 22 : 26, weight: .bold, design: .rounded).monospacedDigit())
                        .foregroundStyle(color)
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                }
            }
        }
    }

    @ViewBuilder private var icon: some View {
        let symbol = block.symbol ?? "questionmark"
        let size = block.size ?? (style.lock ? 26 : style.large ? 54 : 40)
        let colors = (block.colors ?? []).map { style.color($0) }
        Group {
            switch colors.count {
            case 0 where block.color == nil:
                Image(systemName: symbol).symbolRenderingMode(.multicolor).foregroundStyle(style.ink)
            case 0:
                Image(systemName: symbol).symbolRenderingMode(.hierarchical).foregroundStyle(style.color(block.color))
            case 1:
                Image(systemName: symbol).foregroundStyle(colors[0])
            case 2:
                Image(systemName: symbol).symbolRenderingMode(.palette).foregroundStyle(colors[0], colors[1])
            default:
                Image(systemName: symbol).symbolRenderingMode(.palette).foregroundStyle(colors[0], colors[1], colors[2])
            }
        }
        .font(.system(size: style.lock ? min(size, 40) : size))
        .frame(maxWidth: inRow ? nil : .infinity, alignment: CustomWidgetStyle.frame(block.align))
        .widgetAccentable()
        .accessibilityHidden(true)
    }

    @ViewBuilder private var row: some View {
        let children = block.blocks ?? []
        if children.count > 1, children.allSatisfy({ $0.type == "card" }) {
            CustomWidgetTiles(spacing: style.small ? 8 : 12) {
                ForEach(Array(children.enumerated()), id: \.offset) { _, child in
                    let card = CustomWidgetBlockView(block: child, style: style)
                    card.linked(card.tile)
                    card.linked(card.tileContent)
                }
            }
        } else {
            line(children)
        }
    }

    private func line(_ children: [CustomWidgetBlock]) -> some View {
        let tall = children.filter { ["ring", "gauge", "drawing", "icon"].contains($0.type) }.count
        // A figure or a list beside a ring faces its middle.
        return HStack(alignment: tall > 0 && tall < children.count ? .center : .top, spacing: style.small ? 8 : 12) {
            ForEach(Array(children.enumerated()), id: \.offset) { _, child in
                CustomWidgetBlockView(block: child, style: style, inRow: true)
                    // An icon takes its own width, and leaves the rest to what it goes with.
                    .frame(maxWidth: child.type == "icon" ? nil : .infinity, alignment: CustomWidgetStyle.frame(block.align))
            }
        }
    }

    private func column(_ style: CustomWidgetStyle) -> some View {
        VStack(alignment: CustomWidgetStyle.horizontal(block.align), spacing: style.lock ? 1 : style.compact ? 2 : style.small ? 4 : 6) {
            ForEach(Array((block.blocks ?? []).enumerated()), id: \.offset) { _, child in
                CustomWidgetBlockView(block: child, style: style)
            }
        }
        .frame(maxWidth: .infinity, alignment: CustomWidgetStyle.frame(block.align))
    }

    private var card: some View {
        linked(tileContent.background { tile })
    }

    private var tileContent: some View {
        column(style.on(block.background))
            .padding(style.lock ? 4 : style.compact ? 6 : style.small ? 8 : 10)
    }

    private var tile: some View {
        RoundedRectangle(cornerRadius: style.lock ? 6 : 12, style: .continuous)
            .fill(style.flat || block.background == nil ? style.ink.opacity(0.08) : CustomWidgetStyle.hex(block.background ?? "") ?? style.paint(block.background ?? "secondary"))
    }

    @ViewBuilder private func linked(_ content: some View) -> some View {
        if let url = CustomWidgetStyle.url(block.url), !style.lock {
            Link(destination: url) { content }
        } else {
            content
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

/// A single block in a round or one-line place: the Lock Screen's circle and line, a watch face's complications.
struct CustomWidgetSpotView: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle

    var body: some View {
        switch style.size {
        case .inline: line
        case .corner: corner
        default:
            ZStack {
                AccessoryWidgetBackground()
                circle
            }
        }
    }

    @ViewBuilder private var corner: some View {
        #if os(watchOS)
        circle.widgetLabel {
            if let share {
                ProgressView(value: share).tint(style.color(block.color, default: style.tint))
            } else {
                Text(block.label ?? block.caption ?? block.unit ?? "")
            }
        }
        #else
        circle
        #endif
    }

    /// How full the thing is, for the curved bar of a watch face's corner.
    private var share: Double? {
        if let progress = block.progress { return min(max(progress, 0), 1) }
        guard block.type == "gauge", block.amount != nil else { return nil }
        return CustomWidgetGauge.share(block)
    }

    private var value: String {
        switch block.type {
        case "ring": CustomWidgetRingPart.text(of: block)
        case "gauge": CustomWidgetGauge.text(of: block)
        case "metric": block.value ?? "–"
        default: block.text ?? block.label ?? ""
        }
    }

    @ViewBuilder private var line: some View {
        if block.type == "countdown", let to = block.to {
            HStack {
                if let symbol = block.symbol { Image(systemName: symbol) }
                CustomWidgetClock(to: to, format: block.format)
            }
        } else {
            let words = block.type == "text" || block.type == "header" ? [value] : [block.label, value, block.unit].compactMap { $0 }
            if let symbol = block.symbol {
                Label(words.joined(separator: " "), systemImage: symbol)
            } else {
                Text(words.joined(separator: " "))
            }
        }
    }

    @ViewBuilder private var circle: some View {
        switch block.type {
        case "ring":
            let parts = CustomWidgetRingPart.parts(of: block, style: style)
            CustomWidgetRings(parts: parts, middle: Array(parts.prefix(2)), symbol: parts.count > 1 ? nil : block.symbol, ink: style.ink)
        case "gauge":
            CustomWidgetDial(block: block, style: style, round: true).padding(2)
        case "icon":
            Image(systemName: block.symbol ?? "questionmark").font(.title2).foregroundStyle(style.color(block.color)).widgetAccentable()
        case "drawing":
            CustomWidgetDrawing(block: block, style: style).padding(6)
        case "countdown":
            if let to = block.to {
                if let from = block.from, from < to, block.format == "ring" || block.format == "bar" {
                    CustomWidgetLiveRing(range: from...to, color: style.color(block.color, default: style.tint), style: style)
                } else {
                    stack(CustomWidgetClock(to: to, format: block.format))
                }
            }
        default:
            stack(Text(value))
        }
    }

    private func stack(_ figure: some View) -> some View {
        VStack(spacing: 0) {
            if let symbol = block.symbol {
                Image(systemName: symbol).font(.system(size: 11, weight: .semibold)).foregroundStyle(style.color(block.color, default: style.tint)).widgetAccentable()
            }
            figure
                .font(.system(size: 17, weight: .bold, design: .rounded).monospacedDigit())
                .multilineTextAlignment(.center)
                .lineLimit(block.type == "text" ? 2 : 1)
                .minimumScaleFactor(0.45)
            if block.type != "text", let small = block.unit ?? block.label {
                Text(small).font(.system(size: 9, weight: .medium)).foregroundStyle(style.secondary).lineLimit(1).minimumScaleFactor(0.7)
            }
        }
        .padding(.horizontal, 5)
    }
}

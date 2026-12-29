import Charts
import SwiftUI
import WidgetKit

// The forms a widget's blocks take: rings, dial, donut, calendar of squares, line of time, free drawing…

// MARK: - Rings

struct CustomWidgetRingPart: Identifiable {
    let id: Int
    /// 0 to 1.
    let share: Double
    let text: String
    let label: String?
    let color: Color

    /// The ring of a block, then those nested in it, from the outside in.
    static func parts(of block: CustomWidgetBlock, style: CustomWidgetStyle) -> [CustomWidgetRingPart] {
        let rings = [block] + (block.blocks ?? [])
        return rings.enumerated().map { index, ring in
            CustomWidgetRingPart(
                id: index,
                share: min(max(ring.progress ?? 0, 0), 1),
                text: text(of: ring),
                label: ring.label,
                color: style.series(ring.color, index: index, count: rings.count, default: style.tint)
            )
        }
    }

    static func text(of ring: CustomWidgetBlock) -> String {
        if let text = ring.text { return text }
        guard let progress = ring.progress else { return "–" }
        return min(max(progress, 0), 1).formatted(.percent.precision(.fractionLength(0)))
    }
}

/// Progress rings nested from the outside in, as large as the place they are given, with the texts of `middle` inside.
struct CustomWidgetRings: View {
    let parts: [CustomWidgetRingPart]
    let middle: [CustomWidgetRingPart]
    let symbol: String?
    let ink: Color

    var body: some View {
        GeometryReader { geometry in
            let side = min(geometry.size.width, geometry.size.height)
            let line = max(3, side * (parts.count == 1 ? 0.11 : parts.count == 2 ? 0.1 : 0.085))
            let step = line * 1.25
            let hole = max(0, side - 2 * (line + step * CGFloat(parts.count - 1)))
            ZStack {
                ForEach(parts) { part in
                    ring(part, line: line)
                        .padding(line / 2 + step * CGFloat(part.id))
                }
                VStack(spacing: 0) {
                    if let symbol {
                        Image(systemName: symbol)
                            .font(.system(size: hole * (middle.isEmpty ? 0.42 : middle.count == 1 ? 0.22 : 0.16), weight: .semibold))
                            .foregroundStyle(parts.first?.color ?? ink)
                            .accessibilityHidden(true)
                    }
                    ForEach(middle) { part in
                        Text(part.text)
                            .font(.system(size: hole * textScale, weight: .bold, design: .rounded).monospacedDigit())
                            .foregroundStyle(parts.count == 1 ? ink : part.color)
                            .lineLimit(1)
                            .minimumScaleFactor(0.4)
                    }
                }
                .frame(maxWidth: hole * 0.86)
            }
            .frame(width: side, height: side)
        }
        .aspectRatio(1, contentMode: .fit)
    }

    private var textScale: CGFloat {
        switch middle.count {
        case 0, 1: 0.35
        case 2: symbol == nil ? 0.29 : 0.24
        default: symbol == nil ? 0.24 : 0.2
        }
    }

    private func ring(_ part: CustomWidgetRingPart, line: CGFloat) -> some View {
        ZStack {
            Circle()
                .stroke(part.color.opacity(0.22), lineWidth: line)
            Circle()
                .trim(from: 0, to: part.share)
                .stroke(part.color, style: StrokeStyle(lineWidth: line, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .widgetAccentable()
        }
    }
}

/// A name and its value, with a dot of its color; large, the value goes under the name.
struct CustomWidgetLegend: View {
    let label: String
    let value: String
    let color: Color
    let style: CustomWidgetStyle
    var large = false
    var crowded = false

    var body: some View {
        let layout = large ? AnyLayout(VStackLayout(alignment: .leading, spacing: 0)) : AnyLayout(HStackLayout(spacing: 4))
        layout {
            HStack(spacing: 4) {
                Circle().fill(color).frame(width: 6, height: 6)
                Text(label).font(large ? .caption : .caption2).foregroundStyle(style.secondary)
            }
            Text(value)
                .font(.system(size: large ? (crowded ? 17 : 22) : 12, weight: .bold, design: .rounded).monospacedDigit())
                .foregroundStyle(style.ink)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.7)
    }
}

// MARK: - Time that runs by itself

struct CustomWidgetClock: View {
    let to: Date
    let format: String?

    var body: some View {
        switch format {
        case "timer": Text(to, style: .timer)
        case "date": Text(to, format: .dateTime.weekday(.abbreviated).day().month(.abbreviated).hour().minute())
        default: Text(to, style: .relative)
        }
    }
}

/// A bar or a ring that empties until the date, drawn by the system with no reload.
struct CustomWidgetLiveProgress: View {
    let range: ClosedRange<Date>
    let label: String?
    let round: Bool
    let color: Color
    let style: CustomWidgetStyle

    var body: some View {
        if round {
            VStack(spacing: 4) {
                ProgressView(timerInterval: range, countsDown: true) { EmptyView() } currentValueLabel: {
                    Text(range.upperBound, style: .timer)
                        .font(.system(size: style.lock ? 11 : 15, weight: .bold, design: .rounded).monospacedDigit())
                        .multilineTextAlignment(.center)
                        .minimumScaleFactor(0.5)
                        .foregroundStyle(style.ink)
                }
                .progressViewStyle(.circular)
                .tint(color)
                if let label, !style.lock {
                    Text(label).font(.caption.weight(.medium)).foregroundStyle(style.secondary).lineLimit(1)
                }
            }
            .frame(maxWidth: .infinity)
        } else {
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    if let label { Text(label).foregroundStyle(style.secondary) }
                    Spacer(minLength: 4)
                    Text(range.upperBound, style: .relative)
                        .monospacedDigit()
                        .fontWeight(.semibold)
                        .multilineTextAlignment(.trailing)
                        .foregroundStyle(style.ink)
                }
                .font(.caption)
                .lineLimit(1)
                ProgressView(timerInterval: range, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
                    .tint(color)
            }
        }
    }
}

// MARK: - Dial

struct CustomWidgetGauge: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle
    let inRow: Bool

    static func share(_ block: CustomWidgetBlock) -> Double { share(block.amount ?? block.min ?? 0, of: block) }

    static func share(_ value: Double, of block: CustomWidgetBlock) -> Double {
        let low = block.min ?? 0, high = block.max ?? 100
        return high > low ? min(max((value - low) / (high - low), 0), 1) : 0
    }

    static func text(of block: CustomWidgetBlock) -> String {
        block.text ?? block.amount?.formatted(.number.precision(.fractionLength(0...2))) ?? "–"
    }

    var body: some View {
        let beside = style.lock && !inRow
        let layout = beside ? AnyLayout(HStackLayout(spacing: 8)) : AnyLayout(VStackLayout(spacing: style.lock ? 0 : 2))
        let side: CGFloat = style.lock ? 60 : style.large ? 150 : 120
        layout {
            CustomWidgetDial(block: block, style: style)
                .frame(maxWidth: side, maxHeight: side)
                .aspectRatio(1, contentMode: .fit)
            if block.label != nil || block.caption != nil {
                VStack(alignment: beside ? .leading : .center, spacing: 0) {
                    if let label = block.label {
                        Text(label).font(.caption.weight(.medium)).foregroundStyle(beside ? style.ink : style.secondary)
                    }
                    if let caption = block.caption, beside || !style.lock {
                        Text(caption).font(.caption2).foregroundStyle(style.secondary)
                    }
                }
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            }
        }
        .frame(maxWidth: .infinity, alignment: beside ? .leading : .center)
        .accessibilityElement(children: .combine)
    }
}

/// Two thirds of a circle, open at the bottom, with a marker at the value; the unit or the symbol sits in the opening.
struct CustomWidgetDial: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle

    private static let start = 150.0
    private static let sweep = 240.0

    var body: some View {
        let share = CustomWidgetGauge.share(block)
        GeometryReader { geometry in
            let side = min(geometry.size.width, geometry.size.height)
            let line = max(3, side * 0.1)
            let color = style.color(block.color, default: style.tint)
            ZStack {
                if let zones = block.zones, !zones.isEmpty {
                    ForEach(Array(zones.enumerated()), id: \.offset) { index, zone in
                        let from = index == 0 ? 0 : CustomWidgetGauge.share(zones[index - 1].to, of: block)
                        let to = CustomWidgetGauge.share(zone.to, of: block)
                        // Zones are told apart by a gap, and by their shade where the system takes the colors away.
                        arc(from: from + (index == 0 ? 0 : 0.008), to: to - (index == zones.count - 1 ? 0 : 0.008), line: line, cap: .butt)
                            .foregroundStyle(style.series(zone.color, index: zones.count - 1 - index, count: zones.count))
                    }
                } else {
                    arc(from: 0, to: 1, line: line, cap: .round).foregroundStyle(color.opacity(0.22))
                    if block.amount != nil {
                        arc(from: 0, to: share, line: line, cap: .round).foregroundStyle(color).widgetAccentable()
                    }
                }
                if block.amount != nil, block.zones?.isEmpty == false {
                    let angle = Angle.degrees(Self.start + Self.sweep * share).radians
                    let radius = (side - line) / 2
                    Circle()
                        .fill(style.ink)
                        .overlay(Circle().strokeBorder(style.mono ? Color.black : .white.opacity(0.9), lineWidth: line * 0.22))
                        .frame(width: line * 1.45, height: line * 1.45)
                        .offset(x: radius * cos(angle), y: radius * sin(angle))
                        .widgetAccentable()
                }
                Text(CustomWidgetGauge.text(of: block))
                    .font(.system(size: side * 0.27, weight: .bold, design: .rounded).monospacedDigit())
                    .foregroundStyle(style.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.4)
                    .frame(maxWidth: side - 3 * line)
                Group {
                    if let unit = block.unit {
                        Text(unit).foregroundStyle(style.secondary)
                    } else if let symbol = block.symbol {
                        Image(systemName: symbol).foregroundStyle(color).accessibilityHidden(true)
                    }
                }
                .font(.system(size: side * 0.14, weight: .semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .frame(maxWidth: side * 0.5)
                .offset(y: side * 0.33)
            }
            .frame(width: side, height: side)
        }
        .aspectRatio(1, contentMode: .fit)
    }

    private func arc(from: Double, to: Double, line: CGFloat, cap: CGLineCap) -> some View {
        Circle()
            .trim(from: from * Self.sweep / 360, to: max(from, to) * Self.sweep / 360)
            .stroke(style: StrokeStyle(lineWidth: line, lineCap: cap))
            .rotationEffect(.degrees(Self.start))
            .padding(line / 2)
    }
}

// MARK: - Shares of a whole

struct CustomWidgetSplit: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle
    let inRow: Bool

    private struct Part: Identifiable {
        let id: Int
        let from: Double
        let to: Double
        let label: String?
        let text: String
        let color: Color
    }

    private var parts: [Part] {
        let all = block.parts ?? []
        let total = all.reduce(0) { $0 + max($1.value, 0) }
        guard total > 0 else { return [] }
        var at = 0.0
        return all.enumerated().map { index, part in
            let from = at
            at += max(part.value, 0) / total
            return Part(
                id: index, from: from, to: at, label: part.label,
                text: part.text ?? (max(part.value, 0) / total).formatted(.percent.precision(.fractionLength(0))),
                color: style.series(part.color, index: index, count: all.count)
            )
        }
    }

    var body: some View {
        let parts = self.parts
        VStack(alignment: .leading, spacing: 5) {
            if let label = block.label {
                Text(label).font(.caption).foregroundStyle(style.secondary).lineLimit(1)
            }
            if parts.isEmpty {
                Text("Nothing for now").font(.caption).foregroundStyle(style.secondary)
            } else if block.kind == "donut" {
                donut(parts)
            } else {
                bar(parts)
            }
            if let caption = block.caption, !style.lock {
                Text(caption).font(.caption2).foregroundStyle(style.secondary).lineLimit(1)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func bar(_ parts: [Part]) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            GeometryReader { geometry in
                let gap: CGFloat = 2
                let width = max(0, geometry.size.width - gap * CGFloat(parts.count - 1))
                HStack(spacing: gap) {
                    ForEach(parts) { part in
                        Rectangle().fill(part.color).frame(width: width * (part.to - part.from))
                    }
                }
            }
            .frame(height: style.lock ? 8 : 14)
            .clipShape(Capsule())
            .widgetAccentable()
            CustomWidgetFlow(spacing: 10, lineSpacing: 2) {
                ForEach(named(parts, limit: style.lock ? 2 : style.small ? 4 : 8)) { legend($0) }
            }
        }
    }

    private func donut(_ parts: [Part]) -> some View {
        let beside = !inRow && !style.small
        let layout = beside ? AnyLayout(HStackLayout(spacing: style.lock ? 8 : 16)) : AnyLayout(VStackLayout(spacing: 4))
        let side: CGFloat = style.lock ? 56 : style.large ? 160 : 120
        return layout {
            GeometryReader { geometry in
                let side = min(geometry.size.width, geometry.size.height)
                let line = side * 0.17
                ZStack {
                    ForEach(parts) { part in
                        Circle()
                            .trim(from: part.from + (parts.count > 1 ? 0.004 : 0), to: max(part.from + 0.004, part.to - (parts.count > 1 ? 0.004 : 0)))
                            .stroke(part.color, lineWidth: line)
                            .rotationEffect(.degrees(-90))
                            .padding(line / 2)
                    }
                    .widgetAccentable()
                    if let text = block.text {
                        Text(text)
                            .font(.system(size: side * 0.2, weight: .bold, design: .rounded).monospacedDigit())
                            .foregroundStyle(style.ink)
                            .lineLimit(1)
                            .minimumScaleFactor(0.4)
                            .frame(maxWidth: side - 2.4 * line)
                    }
                }
                .frame(width: side, height: side)
            }
            .aspectRatio(1, contentMode: .fit)
            .frame(maxWidth: side, maxHeight: side)
            .aspectRatio(1, contentMode: .fit)
            VStack(alignment: .leading, spacing: style.lock ? 0 : 3) {
                ForEach(named(parts, limit: style.lock || inRow ? 3 : style.small ? 2 : style.large ? 8 : 5)) { legend($0) }
            }
        }
        .frame(maxWidth: .infinity, alignment: beside ? .leading : .center)
    }

    private func named(_ parts: [Part], limit: Int) -> [Part] { Array(parts.filter { $0.label != nil }.prefix(limit)) }

    private func legend(_ part: Part) -> some View {
        CustomWidgetLegend(label: part.label ?? "", value: part.text, color: part.color, style: style)
    }
}

// MARK: - Calendar of squares

/// One column a week, Monday at the top, as many of the last weeks as fit; today is outlined.
struct CustomWidgetHeatmap: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle

    var body: some View {
        let cells = block.cells ?? []
        let color = style.color(block.color, default: style.tint)
        VStack(alignment: .leading, spacing: 4) {
            if let label = block.label {
                Text(label).font(.caption).foregroundStyle(style.secondary).lineLimit(1)
            }
            Canvas { context, size in
                let cell = size.height / 8.2
                let step = cell * 1.2
                guard cell > 0 else { return }
                let columns = min(cells.count / 7, max(1, Int((size.width + cell * 0.2) / step)))
                let shown = Array(cells.suffix(columns * 7))
                let today = shown.lastIndex { $0 != nil }
                for (index, level) in shown.enumerated() {
                    guard let level else { continue }
                    let rect = CGRect(x: CGFloat(index / 7) * step, y: CGFloat(index % 7) * step, width: cell, height: cell)
                    let square = Path(roundedRect: rect, cornerRadius: cell * 0.24)
                    context.fill(square, with: .color(level > 0 ? color.opacity(0.25 + 0.75 * level) : style.ink.opacity(0.1)))
                    if index == today {
                        context.stroke(Path(roundedRect: rect.insetBy(dx: 0.5, dy: 0.5), cornerRadius: cell * 0.24), with: .color(style.ink.opacity(0.7)), lineWidth: 1)
                    }
                }
            }
            .frame(minHeight: style.lock ? 30 : 48, maxHeight: style.lock ? 60 : style.large ? 150 : 104)
            .widgetAccentable()
            .accessibilityHidden(true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - Line of time

struct CustomWidgetTimeline: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle

    var body: some View {
        let spans = block.spans ?? []
        let start = block.from ?? spans.map(\.start).min() ?? style.now
        let end = max(block.to ?? spans.map(\.end).max() ?? start, start.addingTimeInterval(60))
        let lanes = spans.reduce(into: [String?]()) { lanes, span in if !lanes.contains(span.lane) { lanes.append(span.lane) } }
        VStack(alignment: .leading, spacing: 3) {
            if let label = block.label {
                Text(label).font(.caption).foregroundStyle(style.secondary).lineLimit(1)
            }
            if spans.isEmpty {
                Text("Nothing for now").font(.caption).foregroundStyle(style.secondary)
            }
            Grid(alignment: .leading, horizontalSpacing: 6, verticalSpacing: style.lock ? 1 : 3) {
                ForEach(Array(lanes.enumerated()), id: \.offset) { index, lane in
                    GridRow {
                        if lanes.count > 1 {
                            Text(lane ?? "").font(.system(size: style.lock ? 8 : 10)).foregroundStyle(style.secondary).lineLimit(1)
                        }
                        bars(spans.filter { $0.lane == lane }, from: start, to: end, lane: index, of: lanes.count)
                    }
                }
                if !style.lock {
                    GridRow {
                        if lanes.count > 1 { Color.clear.frame(width: 1, height: 1) }
                        axis(from: start, to: end)
                    }
                }
            }
        }
    }

    private func bars(_ spans: [CustomWidgetSpan], from start: Date, to end: Date, lane: Int, of lanes: Int) -> some View {
        let height: CGFloat = style.lock ? (lanes > 2 ? 9 : 16) : lanes == 1 ? 28 : lanes < 4 ? 18 : 12
        return GeometryReader { geometry in
            let width = geometry.size.width
            let at = { (date: Date) -> CGFloat in width * min(max(date.timeIntervalSince(start) / end.timeIntervalSince(start), 0), 1) }
            ZStack(alignment: .topLeading) {
                RoundedRectangle(cornerRadius: 4).fill(style.ink.opacity(0.07))
                ForEach(Array(spans.enumerated()), id: \.offset) { index, span in
                    let x = at(span.start), length = max(at(span.end) - x, 2)
                    let color = style.series(span.color, index: lanes > 1 ? lane : 0, count: lanes, default: lanes > 1 ? nil : style.tint)
                    RoundedRectangle(cornerRadius: min(4, length / 2))
                        .fill(color.opacity(lanes == 1 && span.label != nil ? 0.3 : 1))
                        .overlay(alignment: .leading) {
                            if lanes == 1, let label = span.label, length > 26 {
                                Text(label).font(.system(size: 10, weight: .semibold)).foregroundStyle(style.ink).lineLimit(1).padding(.horizontal, 5)
                            }
                        }
                        .frame(width: length)
                        .offset(x: x)
                }
                .widgetAccentable()
                if style.now > start, style.now < end {
                    Capsule().fill(style.mono ? style.ink : .red).frame(width: 2).offset(x: at(style.now) - 1)
                }
            }
        }
        .frame(height: height)
    }

    private func axis(from start: Date, to end: Date) -> some View {
        let days = end.timeIntervalSince(start) > 36 * 3600
        let text = { (date: Date) -> String in days ? date.formatted(.dateTime.day().month(.abbreviated)) : date.formatted(.dateTime.hour().minute()) }
        return HStack {
            Text(text(start))
            Spacer(minLength: 2)
            Text(text(start.addingTimeInterval(end.timeIntervalSince(start) / 2)))
            Spacer(minLength: 2)
            Text(text(end))
        }
        .font(.system(size: 9).monospacedDigit())
        .foregroundStyle(style.secondary)
        .lineLimit(1)
    }
}

// MARK: - Dots and chips

struct CustomWidgetDots: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle

    var body: some View {
        let color = style.color(block.color, default: style.tint)
        VStack(alignment: .leading, spacing: style.lock ? 2 : 5) {
            if block.label != nil || block.items == nil {
                HStack {
                    if let label = block.label { Text(label).foregroundStyle(style.secondary) }
                    Spacer(minLength: 4)
                    if block.items == nil, let total = block.total {
                        Text(verbatim: "\((block.amount ?? 0).formatted(.number.precision(.fractionLength(0...1)))) / \(total)")
                            .fontWeight(.semibold).monospacedDigit().foregroundStyle(style.ink)
                    }
                }
                .font(.caption)
                .lineLimit(1)
            }
            if let items = block.items {
                HStack(spacing: items.count > 10 ? 3 : 5) {
                    ForEach(Array(items.enumerated()), id: \.offset) { _, item in letter(item, color: color) }
                }
                .frame(maxHeight: style.large ? 40 : 30)
            } else {
                HStack(spacing: (block.total ?? 0) > 10 ? 2 : 5) {
                    ForEach(0..<max(block.total ?? 0, 0), id: \.self) { index in
                        let on = Double(index) < (block.amount ?? 0).rounded(.down)
                        Image(systemName: block.symbol ?? "circle.fill")
                            .resizable()
                            .scaledToFit()
                            .foregroundStyle(on ? color : style.ink.opacity(0.18))
                            .frame(maxWidth: style.large ? 30 : 22)
                            .widgetAccentable(on)
                    }
                }
                .frame(maxHeight: style.lock ? 18 : style.large ? 30 : 22)
                .accessibilityHidden(true)
            }
            if let caption = block.caption, !style.lock {
                Text(caption).font(.caption2).foregroundStyle(style.secondary).lineLimit(1)
            }
        }
    }

    private func letter(_ item: CustomWidgetItem, color: Color) -> some View {
        let on = item.done == true
        let own = item.color.map { style.color($0) } ?? color
        return Circle()
            .fill(on ? own : style.ink.opacity(0.1))
            .overlay {
                Group {
                    if let symbol = item.symbol { Image(systemName: symbol) } else { Text(item.title.prefix(2)) }
                }
                .font(.system(size: 11, weight: .bold, design: .rounded))
                .foregroundStyle(on && !style.flat ? .white : style.ink)
                .minimumScaleFactor(0.5)
                .lineLimit(1)
            }
            .aspectRatio(1, contentMode: .fit)
            .frame(maxWidth: .infinity)
            .widgetAccentable(on && !style.flat)
            .accessibilityLabel(item.title)
            .accessibilityValue(on ? Text(verbatim: "✓") : Text(verbatim: ""))
    }
}

struct CustomWidgetChips: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle

    var body: some View {
        let items = Array((block.items ?? []).prefix(block.max.map { Int($0) } ?? (style.lock ? 3 : style.small ? 5 : 12)))
        CustomWidgetFlow(spacing: 5, lineSpacing: 5) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                let color = style.color(item.color ?? block.color, default: style.tint)
                HStack(spacing: 3) {
                    if let symbol = item.symbol { Image(systemName: symbol) }
                    Text(item.title).lineLimit(1)
                }
                .font((style.lock || style.small ? Font.caption2 : .caption).weight(.semibold))
                .foregroundStyle(color)
                .padding(.horizontal, style.lock ? 5 : 8)
                .padding(.vertical, style.lock ? 1 : 4)
                .background(color.opacity(0.16), in: Capsule())
            }
        }
    }
}

/// Left to right, then on the next line when the width runs out.
struct CustomWidgetFlow: Layout {
    var spacing: CGFloat
    var lineSpacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let places = arrange(subviews, width: proposal.width ?? .infinity)
        return CGSize(width: places.map(\.maxX).max() ?? 0, height: places.map(\.maxY).max() ?? 0)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (subview, place) in zip(subviews, arrange(subviews, width: bounds.width)) {
            subview.place(at: CGPoint(x: bounds.minX + place.minX, y: bounds.minY + place.minY), proposal: ProposedViewSize(place.size))
        }
    }

    private func arrange(_ subviews: Subviews, width: CGFloat) -> [CGRect] {
        var x: CGFloat = 0, y: CGFloat = 0, line: CGFloat = 0
        return subviews.map { subview in
            var size = subview.sizeThatFits(.unspecified)
            size.width = min(size.width, width)
            // Half a point of slack: the width measured is given back rounded.
            if x > 0, x + size.width > width + 0.5 {
                x = 0
                y += line + lineSpacing
                line = 0
            }
            defer {
                x += size.width + spacing
                line = max(line, size.height)
            }
            return CGRect(origin: CGPoint(x: x, y: y), size: size)
        }
    }
}

// MARK: - Chart

struct CustomWidgetChart: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle

    var body: some View {
        let points = Array((block.points ?? []).enumerated())
        let color = style.color(block.color, default: style.tint)
        VStack(alignment: .leading, spacing: 2) {
            if block.label != nil || block.axis == true {
                HStack {
                    if let label = block.label { Text(label).font(.caption).lineLimit(1) }
                    Spacer(minLength: 4)
                    if block.axis == true, let top = points.map(\.element.y).max() {
                        Text(top, format: .number.precision(.fractionLength(0...1))).font(.system(size: 9).monospacedDigit())
                    }
                }
                .foregroundStyle(style.secondary)
            }
            Chart {
                ForEach(points, id: \.offset) { index, point in
                    marks(index: index, point: point, color: point.color.map { style.color($0) } ?? color)
                }
                if let goal = block.goal {
                    RuleMark(y: .value("goal", goal))
                        .foregroundStyle(style.secondary)
                        .lineStyle(StrokeStyle(lineWidth: 1, dash: [3, 3]))
                }
            }
            .chartXAxis(.hidden)
            .chartYAxis(.hidden)
            .chartYScale(domain: .automatic(includesZero: block.kind != "range" && block.kind != "point"))
            .frame(minHeight: style.lock ? 20 : 36, maxHeight: style.large ? 120 : 70)
            if block.axis == true, let first = points.first?.element.x, let last = points.last?.element.x, !style.lock {
                HStack {
                    Text(first)
                    Spacer(minLength: 4)
                    Text(last)
                }
                .font(.system(size: 9))
                .foregroundStyle(style.secondary)
                .lineLimit(1)
            }
        }
    }

    @ChartContentBuilder private func marks(index: Int, point: CustomWidgetPoint, color: Color) -> some ChartContent {
        switch block.kind {
        case "bar":
            // By rank, not by name: « mardi » and « mercredi » may both be written « M ».
            BarMark(x: .value("x", "\(index)"), y: .value("y", point.y))
                .foregroundStyle(color)
                .cornerRadius(2)
        case "range":
            BarMark(x: .value("x", "\(index)"), yStart: .value("low", point.low ?? point.y), yEnd: .value("y", point.y), width: .ratio(0.5))
                .foregroundStyle(color)
                .cornerRadius(3)
        case "point":
            PointMark(x: .value("x", index), y: .value("y", point.y))
                .foregroundStyle(color)
                .symbolSize(24)
        case "area":
            AreaMark(x: .value("x", index), y: .value("y", point.y))
                .foregroundStyle(color.opacity(0.75))
                .interpolationMethod(.monotone)
        default:
            LineMark(x: .value("x", index), y: .value("y", point.y))
                .foregroundStyle(color)
                .interpolationMethod(.catmullRom)
            AreaMark(x: .value("x", index), y: .value("y", point.y))
                .foregroundStyle(LinearGradient(colors: [color.opacity(0.3), color.opacity(0)], startPoint: .top, endPoint: .bottom))
                .interpolationMethod(.catmullRom)
        }
    }
}

// MARK: - Drawing

/// Shapes on a canvas of the bot's size, scaled to the place there is.
struct CustomWidgetDrawing: View {
    let block: CustomWidgetBlock
    let style: CustomWidgetStyle

    var body: some View {
        let width = max(block.width ?? 100, 1), height = max(block.height ?? 100, 1)
        let shapes = block.shapes ?? []
        Canvas { context, size in
            let scale = min(size.width / width, size.height / height)
            context.translateBy(x: (size.width - width * scale) / 2, y: (size.height - height * scale) / 2)
            context.scaleBy(x: scale, y: scale)
            for shape in shapes {
                var layer = context
                layer.opacity = shape.opacity ?? 1
                draw(shape, in: &layer)
            }
        }
        .aspectRatio(width / height, contentMode: .fit)
        .frame(maxWidth: .infinity)
        .widgetAccentable()
    }

    private func draw(_ shape: CustomWidgetShape, in context: inout GraphicsContext) {
        let at = CGPoint(x: shape.x ?? 0, y: shape.y ?? 0)
        let font = Font.system(size: shape.size ?? 12, weight: CustomWidgetStyle.weight(shape.weight) ?? .regular)
        let fill = shape.fill.map { style.paint($0) }
        if let text = shape.text {
            let words = context.resolve(Text(text).font(font).foregroundStyle(fill ?? style.ink))
            let size = words.measure(in: CGSize(width: 10_000, height: 10_000))
            let left = shape.anchor == "middle" ? size.width / 2 : shape.anchor == "end" ? size.width : 0
            // As in SVG, y is the line the letters stand on.
            context.draw(words, at: CGPoint(x: at.x - left, y: at.y - words.firstBaseline(in: size)), anchor: .topLeading)
        } else if let symbol = shape.symbol {
            context.draw(Text(Image(systemName: symbol)).font(font).foregroundStyle(fill ?? style.ink), at: at, anchor: .center)
        } else if let path = Self.path(shape.path ?? []) {
            if let fill {
                if let bottom = shape.fillTo.map({ style.paint($0) }) {
                    let box = path.boundingRect
                    context.fill(path, with: .linearGradient(Gradient(colors: [fill, bottom]), startPoint: CGPoint(x: box.midX, y: box.minY), endPoint: CGPoint(x: box.midX, y: box.maxY)))
                } else {
                    context.fill(path, with: .color(fill))
                }
            }
            if let stroke = shape.stroke {
                let dash = (shape.dash ?? []).map { CGFloat($0) }
                context.stroke(path, with: .color(style.paint(stroke)), style: StrokeStyle(lineWidth: shape.strokeWidth ?? 2, lineCap: dash.isEmpty ? .round : .butt, lineJoin: .round, dash: dash))
            }
        }
    }

    static func path(_ segments: [[Double]]) -> Path? {
        guard !segments.isEmpty else { return nil }
        var path = Path()
        var started = false
        for s in segments {
            switch (s.first, s.count) {
            case (0, 3):
                path.move(to: CGPoint(x: s[1], y: s[2]))
                started = true
            case (1, 3) where started: path.addLine(to: CGPoint(x: s[1], y: s[2]))
            case (2, 7) where started:
                path.addCurve(to: CGPoint(x: s[5], y: s[6]), control1: CGPoint(x: s[1], y: s[2]), control2: CGPoint(x: s[3], y: s[4]))
            case (3, 1) where started: path.closeSubpath()
            default: continue
            }
        }
        return path
    }
}

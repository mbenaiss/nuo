import SwiftUI

enum AgendaText {
    static func time(_ date: Date) -> String { ScheduleText.time(date) }

    static func range(_ item: AgendaItem) -> String {
        if item.allDay { return String(localized: "All day") }
        if item.kind == .reminder { return time(item.start) }
        return "\(time(item.start)) – \(time(item.end))"
    }

    /// "1 h", "45 min", "1 h 30".
    static func duration(_ interval: TimeInterval) -> String {
        let minutes = Int((interval / 60).rounded())
        if minutes < 60 { return String(localized: "\(minutes) min") }
        let hours = minutes / 60, rest = minutes % 60
        if hours >= 24, rest == 0, hours % 24 == 0 { return String(localized: "\(hours / 24) days") }
        return rest == 0 ? String(localized: "\(hours) h") : String(localized: "\(hours) h \(String(format: "%02d", rest))")
    }

    /// "Today", "Tomorrow", "Thursday, October 23".
    static func dayTitle(_ day: Date) -> String {
        let calendar = AgendaCalendar.current
        if calendar.isDateInToday(day) { return String(localized: "Today") }
        if calendar.isDateInTomorrow(day) { return String(localized: "Tomorrow") }
        if calendar.isDateInYesterday(day) { return String(localized: "Yesterday") }
        return capitalized(day.formatted(Date.FormatStyle(locale: .current).weekday(.wide).day().month(.wide)))
    }

    /// Secondary line next to a relative title: "Thursday, October 23".
    static func daySubtitle(_ day: Date) -> String? {
        let calendar = AgendaCalendar.current
        guard calendar.isDateInToday(day) || calendar.isDateInTomorrow(day) || calendar.isDateInYesterday(day) else { return nil }
        return day.formatted(Date.FormatStyle(locale: .current).weekday(.wide).day().month(.wide))
    }

    static func monthTitle(_ date: Date) -> String {
        capitalized(date.formatted(Date.FormatStyle(locale: .current).month(.wide).year()))
    }

    /// Fits between the buttons of the iPhone's bar: the year only when it is not this one.
    static func barMonthTitle(_ date: Date, now: Date = .now) -> String {
        let style = Date.FormatStyle(locale: .current)
        let thisYear = AgendaCalendar.current.isDate(date, equalTo: now, toGranularity: .year)
        return capitalized(date.formatted(thisYear ? style.month(.wide) : style.month(.abbreviated).year()))
    }

    static func shortDay(_ date: Date) -> String {
        date.formatted(Date.FormatStyle(locale: .current).weekday(.abbreviated).day().month(.abbreviated))
    }

    /// "Mon" → "M", for the day strip and the mini month.
    static func weekdayLetter(_ date: Date) -> String {
        String(date.formatted(Date.FormatStyle(locale: .current).weekday(.narrow))).uppercased()
    }

    static func weekdayShort(_ date: Date) -> String {
        capitalized(date.formatted(Date.FormatStyle(locale: .current).weekday(.abbreviated)))
    }

    static func capitalized(_ text: String) -> String { text.prefix(1).uppercased() + text.dropFirst() }

    /// "Google Meet", "Zoom"… from a conference link.
    static func conferenceName(_ url: String) -> String {
        let host = URL(string: url)?.host()?.lowercased() ?? url.lowercased()
        if host.contains("meet.google") { return "Google Meet" }
        if host.contains("zoom") { return "Zoom" }
        if host.contains("teams") { return "Teams" }
        if host.contains("webex") { return "Webex" }
        if host.contains("whereby") { return "Whereby" }
        if host.contains("jit.si") { return "Jitsi" }
        return String(localized: "Video call")
    }

    static func travel(_ seconds: Int) -> String { String(localized: "\(duration(TimeInterval(seconds))) travel") }

    static func alarm(_ minutes: Int) -> String {
        switch minutes {
        case 0: String(localized: "At time of event")
        case 1440: String(localized: "The day before")
        default: String(localized: "\(duration(TimeInterval(minutes * 60))) before")
        }
    }

    static func attendeeStatus(_ status: String) -> (label: String, symbol: String, color: Color) {
        switch status {
        case "accepted": (String(localized: "Accepted"), "checkmark.circle.fill", Color.good)
        case "declined": (String(localized: "Declined"), "xmark.circle.fill", Color.bad)
        case "tentative": (String(localized: "Maybe"), "questionmark.circle.fill", Color.accentInk)
        default: (String(localized: "Awaiting reply"), "clock", Color.text3)
        }
    }
}

extension AgendaItem {
    var tint: Color {
        if kind == .reminder { return (priority ?? 0) > 0 ? ReminderStyle.priorityColor(priority ?? 0) : Color.accent }
        if kind == .booking || kind == .trip { return Color.accent }
        return color.flatMap(Color.init(hexString:)) ?? Color.text2
    }

    /// The calendar's colour made readable for text on its own tint: darker in light mode, lighter in dark mode.
    var inkTint: Color { isBusyOnly ? Color.text2 : tint.mix(with: Color.ink, by: 0.45) }

    /// Days the item covers, start of day each; an all-day end is exclusive.
    var days: [Date] {
        let calendar = AgendaCalendar.current
        let first = calendar.startOfDay(for: start)
        var last = calendar.startOfDay(for: end)
        if allDay || (end > start && end == last) { last = calendar.date(byAdding: .day, value: -1, to: last) ?? last }
        if last < first { return [first] }
        var result: [Date] = []
        var day = first
        while day <= last, result.count < 62 {
            result.append(day)
            day = calendar.date(byAdding: .day, value: 1, to: day) ?? day.addingTimeInterval(86400)
        }
        return result
    }

    var spansDays: Bool { days.count > 1 }

    var conference: URL? { conferenceUrl.flatMap(URL.init(string:)) }
}

/// Diagonal stripes for busy-only events (“Busy”). One small picture repeated: drawn line by line in a canvas, they
/// were most of what made the agenda stutter while it scrolled.
struct HatchPattern: View {
    var color: Color
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        if let tile = HatchTile.image(scale: displayScale) {
            Image(decorative: tile, scale: displayScale)
                .renderingMode(.template)
                .resizable(resizingMode: .tile)
                .foregroundStyle(color)
                .allowsHitTesting(false)
        }
    }
}

/// The square that repeats: a stripe from corner to corner, and the ends of its neighbours in the two other corners.
@MainActor
private enum HatchTile {
    private static var images: [CGFloat: CGImage] = [:]

    static func image(scale: CGFloat) -> CGImage? {
        if let made = images[scale] { return made }
        let side = CalendarMetrics.hatchSpacing, pixels = Int((side * scale).rounded())
        guard pixels > 0, let context = CGContext(
            data: nil, width: pixels, height: pixels, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        context.scaleBy(x: CGFloat(pixels) / side, y: CGFloat(pixels) / side)
        context.setStrokeColor(CGColor(red: 0, green: 0, blue: 0, alpha: 1))
        context.setLineWidth(1)
        for offset in [-side, 0, side] {
            // Past the edges, so that no stripe ends inside the square.
            context.move(to: CGPoint(x: offset - 1, y: -1))
            context.addLine(to: CGPoint(x: offset + side + 1, y: side + 1))
        }
        context.strokePath()
        let image = context.makeImage()
        images[scale] = image
        return image
    }
}

/// Fill of an event block: soft calendar tint, hatched when only “Busy” is known, faded when free or cancelled.
struct EventFill: View {
    let item: AgendaItem

    var body: some View {
        ZStack {
            if item.isBusyOnly {
                Color.chip
                HatchPattern(color: item.tint.opacity(0.35))
            } else {
                item.tint.opacity(item.isFree || item.status == "tentative" ? 0.1 : 0.2)
            }
        }
    }
}

/// A calendar color dot (settings, pickers, chips).
struct CalendarDot: View {
    let color: Color
    var size: CGFloat = 10

    var body: some View {
        Circle().fill(color).frame(width: size, height: size)
    }
}

extension EventDraft {
    /// A new event on `day`: the next half hour today, 9:00 on another day.
    static func blank(on day: Date, calendarId: String?) -> EventDraft {
        let calendar = AgendaCalendar.current
        let start = calendar.isDateInToday(day)
            ? EventParser.nextHalfHour(after: Date(), calendar: calendar)
            : calendar.date(bySettingHour: 9, minute: 0, second: 0, of: day) ?? day
        let end = start.addingTimeInterval(TimeInterval(CalendarMetrics.defaultDurationMinutes * 60))
        return EventDraft(title: "", start: start, end: end, calendarId: calendarId)
    }
}

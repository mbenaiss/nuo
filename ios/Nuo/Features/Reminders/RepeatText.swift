import Foundation

/// Wording of a reminder's `repeat`.
enum RepeatText {
    private static var longDays: [String] { WeekdayNames.long }
    private static var shortDays: [String] { [String(localized: "reminder.day.short.0", defaultValue: "Sun"), String(localized: "reminder.day.short.1", defaultValue: "Mon"), String(localized: "reminder.day.short.2", defaultValue: "Tue"), String(localized: "reminder.day.short.3", defaultValue: "Wed"), String(localized: "reminder.day.short.4", defaultValue: "Thu"), String(localized: "reminder.day.short.5", defaultValue: "Fri"), String(localized: "reminder.day.short.6", defaultValue: "Sat")] }

    /// The French wording keeps its historical space-separated abbreviations; other languages read better with commas.
    private static var daySeparator: String { Bundle.main.preferredLocalizations.first == "fr" ? " " : ", " }

    static func describe(_ rule: String) -> String {
        switch rule {
        case "daily": return String(localized: "Every day")
        case "weekly": return String(localized: "Every week")
        case "monthly": return String(localized: "Every month")
        case "yearly": return String(localized: "Every year")
        default: break
        }
        let fields = rule.split(separator: " ").map(String.init)
        guard fields.count == 5, let minute = Int(fields[0]), let hour = Int(fields[1]) else { return String(localized: "Recurring") }
        let at = ScheduleText.time(hour: hour, minute: minute)
        switch (fields[2], fields[3], fields[4]) {
        case ("*", "*", "*"): return String(localized: "Every day at \(at)")
        case ("*", "*", "1-5"), ("*", "*", "1,2,3,4,5"): return String(localized: "Weekdays at \(at)")
        case ("*", "*", _):
            guard let days = CronSpec(rule)?.weekdays else { return String(localized: "Recurring") }
            let list = ScheduleRule.weekOrder.filter(days.contains)
            if list.count == 7 { return String(localized: "Every day at \(at)") }
            if list.count == 1 { return String(localized: "Every \(longDays[list[0]]) at \(at)") }
            return String(localized: "On \(list.map { shortDays[$0] }.joined(separator: daySeparator)) at \(at)")
        case let (day, "*", "*") where Int(day) != nil:
            return String(localized: "On day \(day == "1" ? String(localized: "repeat.firstDay", defaultValue: "1") : day) of each month at \(at)")
        case let (day, month, "*") where Int(day) != nil:
            if let m = Int(month), (1...12).contains(m) {
                return String(localized: "Every year on \(Calendar.current.monthSymbols[m - 1]) \(day == "1" ? String(localized: "repeat.firstDay", defaultValue: "1") : day)")
            }
            return String(localized: "Yearly")
        default:
            return String(localized: "Recurring")
        }
    }

    static func short(_ rule: String) -> String {
        switch rule {
        case "daily": return String(localized: "Daily")
        case "weekly": return String(localized: "Weekly")
        case "monthly": return String(localized: "Monthly")
        case "yearly": return String(localized: "Yearly")
        default: return describe(rule).replacingOccurrences(of: #" (?:à|at) \d{1,2}:\d{2}"#, with: "", options: .regularExpression)
        }
    }
}

/// The choices of the « Repeat » picker; `custom` keeps a rule none of the others says.
enum RepeatChoice: String, CaseIterable, Identifiable {
    case none, daily, weekdays, weekly, monthly, yearly, custom
    var id: String { rawValue }

    var label: String {
        switch self {
        case .none: String(localized: "Never")
        case .daily: String(localized: "Every day")
        case .weekdays: String(localized: "Weekdays")
        case .weekly: String(localized: "Every week")
        case .monthly: String(localized: "Every month")
        case .yearly: String(localized: "Every year")
        case .custom: String(localized: "Custom")
        }
    }

    init(rule: String?) {
        guard let rule else { self = .none; return }
        switch rule {
        case "daily": self = .daily
        case "weekly": self = .weekly
        case "monthly": self = .monthly
        case "yearly": self = .yearly
        default:
            let fields = rule.split(separator: " ").map(String.init)
            // Several times a day (« 0 8,20 * * * ») fits none of the choices: saving one would keep a single time.
            guard fields.count == 5, Int(fields[0]) != nil, Int(fields[1]) != nil else { self = .custom; return }
            switch (fields[2], fields[3], fields[4]) {
            case ("*", "*", "*"): self = .daily
            case ("*", "*", "1-5"), ("*", "*", "1,2,3,4,5"): self = .weekdays
            case let ("*", "*", days) where Int(days) != nil: self = .weekly
            case let (day, "*", "*") where Int(day) != nil: self = .monthly
            case let (day, month, "*") where Int(day) != nil && Int(month) != nil: self = .yearly
            default: self = .custom
            }
        }
    }

    /// Cron anchored on the due date (time, weekday, day of month).
    func rule(due: Date?, original: String?) -> String? {
        let calendar = Calendar.current
        guard let due else {
            switch self {
            case .none: return nil
            case .daily: return "daily"
            case .weekdays: return "0 9 * * 1-5"
            case .weekly: return "weekly"
            case .monthly: return "monthly"
            case .yearly: return "yearly"
            case .custom: return original
            }
        }
        let parts = calendar.dateComponents([.minute, .hour, .day, .month, .weekday], from: due)
        let m = parts.minute ?? 0, h = parts.hour ?? 9
        switch self {
        case .none: return nil
        case .daily: return "\(m) \(h) * * *"
        case .weekdays: return "\(m) \(h) * * 1-5"
        case .weekly: return "\(m) \(h) * * \((parts.weekday ?? 1) - 1)"
        case .monthly: return "\(m) \(h) \(parts.day ?? 1) * *"
        case .yearly: return "\(m) \(h) \(parts.day ?? 1) \(parts.month ?? 1) *"
        case .custom: return original
        }
    }
}

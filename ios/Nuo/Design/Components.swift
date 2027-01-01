import SwiftUI

enum Effort {
    static func label(_ value: String?) -> String {
        switch value?.lowercased() {
        case "minimal": String(localized: "effort.minimal", defaultValue: "Minimal")
        case "low": String(localized: "effort.low", defaultValue: "Fast")
        case "medium": String(localized: "effort.medium", defaultValue: "Medium")
        case "high": String(localized: "effort.high", defaultValue: "High")
        case "xhigh", "max": String(localized: "effort.max", defaultValue: "Max")
        case let other?: other.capitalized
        case nil: String(localized: "effort.default", defaultValue: "Default")
        }
    }

    static func symbol(_ value: String?) -> String {
        switch value?.lowercased() {
        case "minimal", "low": "gauge.with.dots.needle.0percent"
        case "medium": "gauge.with.dots.needle.50percent"
        case "high": "gauge.with.dots.needle.67percent"
        default: "gauge.with.dots.needle.100percent"
        }
    }
}

/// Rebuilds only its content when an observed value the content reads changes, and leaves the view around it alone.
struct Observing<Content: View>: View {
    @ViewBuilder let content: () -> Content

    var body: some View { content() }
}

extension View {
    /// `onChange` of an observed value, which this view's own `body` then does not read.
    func onObservedChange<Value: Equatable>(of value: @escaping () -> Value, perform action: @escaping (Value, Value) -> Void) -> some View {
        modifier(ObservedChange(value: value, action: action))
    }
}

private struct ObservedChange<Value: Equatable>: ViewModifier {
    let value: () -> Value
    let action: (Value, Value) -> Void

    func body(content: Content) -> some View { content.onChange(of: value(), action) }
}

extension AgentInfo {
    /// Readable agent name ("Claude Code" etc.) for menus.
    var displayName: String { name }
}

/// Short model name without the vendor prefix ("Claude Sonnet 5" → "Sonnet 5").
func shortModelName(_ name: String) -> String {
    for prefix in ["Claude ", "Gemini ", "Grok "] where name.hasPrefix(prefix) {
        return String(name.dropFirst(prefix.count))
    }
    return name
}

/// A bot's character, or its own image when it has one.
struct BotAvatar: View {
    let emoji: String
    let color: String
    var name: String?
    var logo: String?
    var icon: String?
    var eyes = BotCharacter.Eyes.awake
    var size: CGFloat = 44
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        BotLogoImage(logo: logo, size: size) {
            let character = BotCharacter(emoji: emoji, color: color, name: name, icon: icon)
            if size >= BotScene.smallest, !reduceMotion {
                LayerStage(scene: BotScene(character: character, eyes: eyes, size: size, seed: name ?? emoji)).accessibilityHidden(true)
            } else {
                BotCharacterView(character: character, eyes: eyes, size: size)
            }
        }
        .frame(width: size, height: size)
    }
}

extension BotAvatar {
    init(config: BotConfig?, eyes: BotCharacter.Eyes = .awake, size: CGFloat = 44) {
        self.init(emoji: config?.emoji ?? "", color: config?.color ?? "", name: config?.name, logo: config?.logo, icon: config?.icon, eyes: eyes, size: size)
    }
}

struct Badge: View {
    let text: String
    var dot: Color?
    var tint: Color = .text2
    var fill: Color = .chip

    var body: some View {
        HStack(spacing: 5) {
            if let dot { Circle().fill(dot).frame(width: 6, height: 6) }
            Text(text).lineLimit(1)
        }
        .font(.caption2.weight(.semibold))
        .foregroundStyle(tint)
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .background(fill, in: Capsule())
    }
}

struct SectionHeader: View {
    private let title: Text

    init(title: LocalizedStringKey) { self.title = Text(title) }

    @_disfavoredOverload init<S: StringProtocol>(title: S) { self.title = Text(title) }

    var body: some View {
        title
            .textCase(nil)
            .font(.headline)
            .foregroundStyle(Color.ink)
    }
}

struct InkButtonStyle: ButtonStyle {
    var prominent = true
    var destructive = false

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 15)
            .foregroundStyle(prominent ? Color.onAccent : destructive ? Color.bad : Color.ink)
            .actionSurface(prominent: prominent)
            .opacity(configuration.isPressed ? 0.8 : 1)
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.8), value: configuration.isPressed)
    }
}

/// Sectioned screen: an inset-grouped list on iPhone, a grouped form on the Mac, where a plain list
/// stretches the card-coloured rows edge to edge.
struct GroupedList<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        #if os(macOS)
        Form { content }.formStyle(.grouped)
        #else
        List { content }
        #endif
    }
}

struct PressableStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.75), value: configuration.isPressed)
    }
}

/// Text button in the action colour: the system link style stays blue whatever the tint.
struct TextLinkStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundStyle(isEnabled ? Color.accentInk : Color.text3)
            .opacity(configuration.isPressed ? 0.6 : 1)
            .contentShape(Rectangle())
    }
}

extension EnvironmentValues {
    /// Shortcuts three to a line are narrow: the icon goes over the name.
    @Entry var stacksShortcut = false
}

/// A shortcut at the top of the home screen: an icon, a name, how many it holds, in the middle of a card of its own.
struct HomeShortcutLabel: View {
    let title: LocalizedStringKey
    let symbol: String
    var count: Int?
    /// Something in it waits for the user.
    var urgent = false
    @Environment(\.stacksShortcut) private var stacked
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Group {
            if stacked {
                VStack(spacing: 6) {
                    icon.font(.title3.weight(.medium))
                        .frame(height: 26)
                        // Beside the icon without moving it: the icon stays over the middle of the name.
                        .overlay(alignment: .topTrailing) { number.fixedSize().alignmentGuide(.trailing) { $0[.leading] - 5 } }
                    name.accessibilitySortPriority(1)
                }
                .accessibilityElement(children: .combine)
            } else {
                HStack(spacing: 6) {
                    icon.font(.body.weight(.medium))
                    name
                    number
                }
            }
        }
        .padding(.horizontal, stacked ? 6 : Spacing.xs)
        .padding(.vertical, stacked ? Spacing.sm : Spacing.xs)
        .frame(maxWidth: .infinity, minHeight: 54)
        .background(Color.raised, in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
        .contentShape(Rectangle())
    }

    private var icon: some View { Image(systemName: symbol).foregroundStyle(Color.ink) }

    private var name: some View {
        Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink).lineLimit(1)
            // A single word cannot go on a second line.
            .minimumScaleFactor(typeSize.isAccessibilitySize ? 0.6 : 0.8)
    }

    @ViewBuilder
    private var number: some View {
        if let count, count > 0 {
            Text(count, format: .number)
                .font(.subheadline.weight(.semibold).monospacedDigit())
                .foregroundStyle(urgent ? Color.accentInk : Color.text2)
        }
    }
}

/// Round ink button: send, mic, stop.
struct RoundIconButton: View {
    let symbol: String
    var size: CGFloat = 44
    var fill: Color = .inkFill
    var foreground: Color = .onInk
    var label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: size * 0.4, weight: .semibold))
                .foregroundStyle(foreground)
                .frame(width: size, height: size)
                .background(fill, in: Circle())
                .contentTransition(.symbolEffect(.replace))
        }
        .buttonStyle(PressableStyle())
        .accessibilityLabel(label)
    }
}

/// The mic glyph from the mockups (filled dot in a ring).
struct VoiceGlyph: View {
    var size: CGFloat = 18
    var body: some View {
        ZStack {
            Circle().strokeBorder(Color.onInk, lineWidth: size * 0.12)
            Circle().fill(Color.onInk).padding(size * 0.28)
        }
        .frame(width: size, height: size)
    }
}

extension Date {
    var relativeLabel: String {
        let interval = Date().timeIntervalSince(self)
        if interval < 60 { return String(localized: "just now") }
        if Calendar.current.isDateInToday(self) { return formatted(date: .omitted, time: .shortened) }
        if Calendar.current.isDateInYesterday(self) { return String(localized: "yesterday") }
        if interval < 7 * 86400 { return formatted(.dateTime.weekday(.wide)) }
        return formatted(.dateTime.day().month(.abbreviated))
    }
}

func durationLabel(_ ms: Int) -> String {
    if ms < 950 {
        let tenths = Double(max(1, Int((Double(ms) / 100).rounded()))) / 10
        return "\(tenths.formatted(.number.precision(.fractionLength(1)))) s"
    }
    let seconds = max(1, Int((Double(ms) / 1000).rounded()))
    if seconds < 60 { return "\(seconds) s" }
    return "\(seconds / 60) min \(String(format: "%02d", seconds % 60))"
}

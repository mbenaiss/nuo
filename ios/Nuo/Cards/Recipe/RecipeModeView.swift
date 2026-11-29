import SwiftUI
import UserNotifications

/// Cooking a recipe: ingredients to tick for the chosen servings, one step at a time with its timer, the score, then
/// whether to log the meal. The screen stays on while it is open.
struct RecipeModeView: View {
    enum Page: String, Identifiable, Hashable {
        case ingredients, steps, score, finish
        var id: String { rawValue }
    }

    let recipe: RecipePayload
    let canLog: Bool
    let log: (String) -> Void
    @State private var page: Page
    @State private var servings: Double
    @State private var checked: Set<Int> = []
    @State private var step = 0
    @State private var timer = RecipeTimer()
    @State private var moment = MealMoment.at(.now)
    @State private var eaten: Double = 1
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase

    init(recipe: RecipePayload, start: Page, canLog: Bool, log: @escaping (String) -> Void) {
        self.recipe = recipe
        self.canLog = canLog
        self.log = log
        _page = State(initialValue: start == .finish && !canLog ? .ingredients : start)
        _servings = State(initialValue: Double(recipe.servings))
    }

    private var tabs: [Page] {
        [recipe.ingredients.isEmpty ? nil : .ingredients, recipe.steps.isEmpty ? nil : .steps, recipe.score == nil ? nil : .score]
            .compactMap { $0 }
    }

    var body: some View {
        VStack(spacing: 0) {
            topBar
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.md) {
                    if page == .ingredients { heading }
                    if page != .finish, tabs.count > 1 {
                        Picker(String(localized: "Section"), selection: $page) {
                            ForEach(tabs) { tab in Text(title(tab)).tag(tab) }
                        }
                        .pickerStyle(.segmented)
                        .labelsHidden()
                    }
                    switch page {
                    case .ingredients: ingredientList
                    case .steps: stepView
                    case .score: if let score = recipe.score { FoodScoreDetail(score: score) }
                    case .finish: finish
                    }
                }
                .padding(.horizontal, Spacing.md)
                .padding(.bottom, Spacing.xxl * 3)
            }
            .scrollDismissesKeyboard(.immediately)
        }
        .background(Color.canvas)
        .safeAreaInset(edge: .bottom) { bottomBar }
        .onAppear { keepAwake(true) }
        .onDisappear {
            keepAwake(false)
            timer.cancel()
        }
        .onChange(of: scenePhase) { _, phase in timer.scenePhaseChanged(active: phase == .active, recipe: recipe.name) }
        #if os(macOS)
        .frame(minWidth: 460, minHeight: 680)
        #endif
    }

    private func title(_ page: Page) -> String {
        switch page {
        case .ingredients: String(localized: "Ingredients")
        case .steps: String(localized: "Steps")
        case .score: String(localized: "Score")
        case .finish: String(localized: "Done")
        }
    }

    // MARK: - Header

    private var topBar: some View {
        HStack(spacing: Spacing.xs) {
            Button { dismiss() } label: {
                Image(systemName: "xmark").font(.body.weight(.semibold)).foregroundStyle(Color.ink)
                    .frame(width: 36, height: 36).background(Color.chip, in: Circle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(String(localized: "Close"))
            Spacer()
            if page == .steps {
                Label(String(localized: "Screen stays on"), systemImage: "sun.max.fill")
                    .font(.caption.weight(.semibold)).foregroundStyle(Color.text2)
                Spacer()
            }
            if let score = recipe.score, page != .score {
                Button { page = .score } label: {
                    Text(verbatim: "\(score.label)/20")
                        .font(.caption.weight(.bold).monospacedDigit()).foregroundStyle(score.level.color)
                        .padding(.horizontal, 10).padding(.vertical, 5)
                        .background(score.level.color.opacity(0.16), in: Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(String(localized: "Quality \(score.label) out of 20, \(score.level.label)"))
            }
        }
        .padding(.horizontal, Spacing.md)
        .padding(.vertical, Spacing.sm)
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text(recipe.name).font(.title.weight(.bold)).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
            let chips = [recipe.time.map { "⏱ " + $0.line(maxFraction: 0) }, recipe.prep, recipe.difficulty, recipe.keeps].compactMap { $0 }
            if !chips.isEmpty {
                FlowChips(items: chips)
            }
            Stepper(value: $servings, in: 1...12, step: 1) {
                HStack {
                    Text("Servings").foregroundStyle(Color.text2)
                    Spacer()
                    Text(RecipeText.servings(servings)).font(.body.weight(.semibold).monospacedDigit()).foregroundStyle(Color.ink)
                }
            }
            .padding(.horizontal, Spacing.sm).padding(.vertical, Spacing.xs)
            .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
        }
    }

    // MARK: - Ingredients

    private var ingredientList: some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            ForEach(Array(recipe.groups.enumerated()), id: \.offset) { _, group in
                VStack(alignment: .leading, spacing: 0) {
                    if let name = group.name {
                        Kicker(text: name, tint: Color.text2).padding(.top, Spacing.xs)
                    }
                    ForEach(group.ingredients, id: \.index) { entry in
                        ingredientRow(entry.index, entry.ingredient)
                        Divider().overlay(Color.line)
                    }
                }
            }
        }
    }

    private func ingredientRow(_ index: Int, _ ingredient: RecipeIngredient) -> some View {
        let done = checked.contains(index)
        return Button {
            Haptics.selection()
            withAnimation(.snappy) { if done { checked.remove(index) } else { checked.insert(index) } }
        } label: {
            HStack(spacing: Spacing.sm) {
                Image(systemName: done ? "checkmark.circle.fill" : "circle")
                    .font(.title3).foregroundStyle(done ? Color.good : Color.text3)
                Text(ingredient.name)
                    .font(.body).foregroundStyle(done ? Color.text3 : Color.ink)
                    .strikethrough(done, color: Color.text3)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if let amount = ingredient.amount(servings: servings, base: recipe.servings) {
                    Text(amount).font(.subheadline.monospacedDigit()).foregroundStyle(done ? Color.text3 : Color.text2)
                }
            }
            .padding(.vertical, Spacing.sm)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(done ? .isSelected : [])
    }

    // MARK: - Steps

    @ViewBuilder private var stepView: some View {
        if recipe.steps.indices.contains(step) {
            let current = recipe.steps[step]
            VStack(alignment: .leading, spacing: Spacing.md) {
                HStack(spacing: 5) {
                    ForEach(recipe.steps.indices, id: \.self) { index in
                        Capsule().fill(index <= step ? Color.accent : Color.chip).frame(height: 4)
                    }
                }
                Kicker(text: String(localized: "Step \(step + 1) of \(recipe.steps.count)"), tint: .accentInk)
                Text(inlineMarkdown(current.text))
                    .font(.title2.weight(.semibold)).foregroundStyle(Color.ink)
                    .fixedSize(horizontal: false, vertical: true)
                    .id(step)
                    .transition(.opacity)
                if !current.uses.isEmpty {
                    VStack(alignment: .leading, spacing: Spacing.xs) {
                        Kicker(text: String(localized: "For this step"), tint: Color.text2)
                        FlowChips(items: current.uses.map { recipe.use($0, servings: servings) }, font: .subheadline, foreground: .ink)
                    }
                }
                if let minutes = current.timer, minutes > 0 {
                    TimerCard(timer: $timer, step: step, minutes: minutes, recipe: recipe.name)
                }
                if let tip = current.tip {
                    CardNote(text: tip, symbol: "lightbulb.fill", tint: .accent)
                }
            }
        }
    }

    // MARK: - Finish

    private var finish: some View {
        VStack(spacing: Spacing.lg) {
            VStack(spacing: Spacing.xs) {
                Image(systemName: "fork.knife.circle.fill").font(.system(size: 56)).foregroundStyle(Color.accent)
                Text("Enjoy your meal!").font(.title.weight(.bold)).foregroundStyle(Color.ink)
                Text("Shall I log it in today's tracking?").font(.body).foregroundStyle(Color.text2).multilineTextAlignment(.center)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, Spacing.lg)
            VStack(alignment: .leading, spacing: Spacing.sm) {
                Kicker(text: String(localized: "Meal"), tint: Color.text2)
                HStack(spacing: 6) {
                    ForEach(MealMoment.allCases, id: \.self) { option in
                        Button {
                            Haptics.selection()
                            moment = option
                        } label: {
                            Text(option.label)
                                .font(.footnote.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
                                .foregroundStyle(moment == option ? Color.accentInk : Color.text2)
                                .frame(maxWidth: .infinity).padding(.vertical, Spacing.sm)
                                .background(moment == option ? Color.accentSoft : Color.chip, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                                .overlay {
                                    if moment == option {
                                        RoundedRectangle(cornerRadius: Radius.sm, style: .continuous).strokeBorder(Color.accent, lineWidth: 1.5)
                                    }
                                }
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(moment == option ? .isSelected : [])
                    }
                }
                Stepper(value: $eaten, in: 0.5...6, step: 0.5) {
                    HStack {
                        Text("I ate").foregroundStyle(Color.text2)
                        Spacer()
                        Text(RecipeText.servings(eaten)).font(.body.weight(.semibold).monospacedDigit()).foregroundStyle(Color.ink)
                    }
                }
                .padding(.horizontal, Spacing.sm).padding(.vertical, Spacing.xs)
                .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
                let macros = RecipeText.macros(recipe, scale: eaten)
                if recipe.calories != nil || !macros.isEmpty {
                    TileGrid(minimum: 92) {
                        if let calories = recipe.calories, let number = calories.number, calories.text == nil {
                            StatTile(label: String(localized: "Calories"), quantity: CardQuantity(text: nil, number: (number * eaten).rounded(), unit: calories.unit), maxFraction: 0)
                        }
                        ForEach(macros.filter { $0.kcalPerGram != nil }, id: \.label) { macro in
                            StatTile(label: macro.label, quantity: macro.quantity, dot: macro.color)
                        }
                    }
                }
            }
            .card()
        }
    }

    // MARK: - Bottom bar

    @ViewBuilder private var bottomBar: some View {
        HStack(spacing: Spacing.sm) {
            switch page {
            case .ingredients:
                Text("\(checked.count) of \(recipe.ingredients.count) ready")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Color.text2)
                    .frame(maxWidth: .infinity)
                if !recipe.steps.isEmpty {
                    barButton(String(localized: "Start"), symbol: "chevron.right", prominent: true) { go(.steps) }
                } else if canLog {
                    barButton(String(localized: "I cooked it"), symbol: "checkmark", prominent: true) { go(.finish) }
                }
            case .steps:
                barButton(String(localized: "Previous"), symbol: "chevron.left", prominent: false) { move(-1) }
                    .disabled(step == 0)
                if step < recipe.steps.count - 1 {
                    barButton(String(localized: "recipe.next", defaultValue: "Next"), symbol: "chevron.right", prominent: true) { move(1) }
                } else {
                    barButton(String(localized: "Finish"), symbol: "checkmark", prominent: true) {
                        if canLog { go(.finish) } else { dismiss() }
                    }
                }
            case .score:
                if canLog {
                    barButton(String(localized: "Log this meal"), symbol: "plus", prominent: true) { go(.finish) }
                }
            case .finish:
                VStack(spacing: Spacing.xs) {
                    barButton(String(localized: "Log this meal"), symbol: nil, prominent: true) {
                        Haptics.success()
                        log(recipe.logMessage(servings: eaten, moment: moment))
                        dismiss()
                    }
                    Button(String(localized: "Not this time")) { dismiss() }
                        .font(.body.weight(.semibold)).foregroundStyle(Color.text2).buttonStyle(.plain)
                        .padding(.vertical, Spacing.xs)
                }
            }
        }
        .padding(.horizontal, Spacing.md)
        .padding(.top, Spacing.sm)
        .padding(.bottom, Spacing.xs)
        .background {
            Rectangle().fill(Color.canvas).ignoresSafeArea(edges: .bottom)
                .shadow(color: .black.opacity(0.25), radius: 12, y: -4)
        }
    }

    private func barButton(_ title: String, symbol: String?, prominent: Bool, action: @escaping () -> Void) -> some View {
        Button {
            Haptics.tap()
            action()
        } label: {
            HStack(spacing: Spacing.xxs) {
                if let symbol, symbol != "chevron.right" { Image(systemName: symbol) }
                Text(title).lineLimit(1)
                if let symbol, symbol == "chevron.right" { Image(systemName: symbol) }
            }
            .font(.headline)
            .foregroundStyle(prominent ? Color.white : Color.ink)
            .frame(maxWidth: .infinity).frame(height: 52)
            .background(prominent ? Color.accent : Color.chip, in: Capsule())
        }
        .buttonStyle(.plain)
    }

    private func go(_ next: Page) {
        withAnimation(.smooth) { page = next }
    }

    private func move(_ delta: Int) {
        withAnimation(.smooth) { step = min(max(0, step + delta), recipe.steps.count - 1) }
    }

    private func keepAwake(_ on: Bool) {
        #if os(iOS)
        UIApplication.shared.isIdleTimerDisabled = on
        #endif
    }
}

/// Chips that wrap onto as many lines as they need.
private struct FlowChips: View {
    let items: [String]
    var font: Font = .footnote
    var foreground: Color = .text2

    var body: some View {
        FlowLayout(spacing: 6) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                Text(item).font(font).foregroundStyle(foreground)
                    .padding(.horizontal, 10).padding(.vertical, 6)
                    .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
            }
        }
    }
}

private struct FlowLayout: Layout {
    var spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? .infinity
        var x: CGFloat = 0, y: CGFloat = 0, line: CGFloat = 0, widest: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0, x + size.width > width {
                y += line + spacing
                x = 0
                line = 0
            }
            x += size.width + spacing
            line = max(line, size.height)
            widest = max(widest, x - spacing)
        }
        return CGSize(width: min(widest, width), height: y + line)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX, y = bounds.minY, line: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > bounds.minX, x + size.width > bounds.maxX {
                y += line + spacing
                x = bounds.minX
                line = 0
            }
            subview.place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
            x += size.width + spacing
            line = max(line, size.height)
        }
    }
}

// MARK: - Timer

/// The running timer of a step. Its end is a date, so it keeps counting while the app is in the background, where a
/// notification (shown on the watch too) says it is done.
struct RecipeTimer: Equatable {
    var step: Int?
    var total: TimeInterval = 0
    var endsAt: Date?
    /// Time left while paused.
    var left: TimeInterval = 0

    static let notification = "recipe-timer"

    var running: Bool { endsAt != nil }

    func remaining(at now: Date) -> TimeInterval {
        endsAt.map { max(0, $0.timeIntervalSince(now)) } ?? left
    }

    mutating func start(step: Int, minutes: Double) {
        if self.step != step {
            self.step = step
            total = minutes * 60
            left = total
        }
        if left <= 0 { left = total }
        endsAt = Date.now.addingTimeInterval(left)
    }

    mutating func pause() {
        left = remaining(at: .now)
        endsAt = nil
    }

    mutating func add(_ seconds: TimeInterval) {
        total += seconds
        if let endsAt { self.endsAt = endsAt.addingTimeInterval(seconds) } else { left += seconds }
    }

    mutating func cancel() {
        self = RecipeTimer()
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.notification])
    }

    /// In front, the card shows the end; in the background, a notification does.
    func scenePhaseChanged(active: Bool, recipe: String) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [Self.notification])
        guard !active, let step, let endsAt else { return }
        let left = endsAt.timeIntervalSinceNow
        guard left > 1 else { return }
        let content = UNMutableNotificationContent()
        content.title = String(localized: "Timer done")
        content.body = String(localized: "\(recipe) · step \(step + 1)")
        content.sound = .default
        center.add(UNNotificationRequest(identifier: Self.notification, content: content,
                                         trigger: UNTimeIntervalNotificationTrigger(timeInterval: left, repeats: false)))
    }
}

private struct TimerCard: View {
    @Binding var timer: RecipeTimer
    let step: Int
    let minutes: Double
    let recipe: String
    @State private var rang = false

    var body: some View {
        let mine = timer.step == step
        TimelineView(.periodic(from: .now, by: 1)) { context in
            let left = mine ? timer.remaining(at: context.date) : minutes * 60
            let total = mine ? max(timer.total, 1) : minutes * 60
            HStack(spacing: Spacing.md) {
                Button {
                    Haptics.tap()
                    if mine && timer.running { timer.pause() } else {
                        rang = false
                        timer.start(step: step, minutes: minutes)
                        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
                    }
                } label: {
                    ZStack {
                        Circle().stroke(Color.accent.opacity(0.2), lineWidth: 5)
                        Circle().trim(from: 0, to: left / total)
                            .stroke(Color.accent, style: StrokeStyle(lineWidth: 5, lineCap: .round))
                            .rotationEffect(.degrees(-90))
                        Image(systemName: mine && timer.running ? "pause.fill" : "play.fill")
                            .font(.title3).foregroundStyle(Color.accentInk)
                    }
                    .frame(width: 58, height: 58)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(mine && timer.running ? String(localized: "Pause the timer") : String(localized: "Start the timer"))
                VStack(alignment: .leading, spacing: 2) {
                    Text(Duration.seconds(left.rounded(.up)).formatted(.time(pattern: .minuteSecond)))
                        .font(.system(.largeTitle, design: .rounded, weight: .bold).monospacedDigit())
                        .foregroundStyle(left <= 0 && mine ? Color.good : Color.ink)
                    Text(left <= 0 && mine ? String(localized: "Time's up") : String(localized: "Timer · \(RecipeIngredient.format(minutes, unit: nil)) min"))
                        .font(.caption).foregroundStyle(Color.accentInk)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Button {
                    Haptics.tap()
                    if !mine { timer.start(step: step, minutes: minutes); timer.pause() }
                    timer.add(60)
                } label: {
                    Text(verbatim: "+1 min").font(.subheadline.weight(.semibold)).foregroundStyle(Color.accentInk)
                        .padding(.horizontal, Spacing.sm).padding(.vertical, Spacing.xs)
                        .background(Color.accent.opacity(0.16), in: Capsule())
                }
                .buttonStyle(.plain)
            }
            .onChange(of: left <= 0 && mine && timer.running) { _, done in
                guard done, !rang else { return }
                rang = true
                timer.pause()
                Haptics.success()
            }
        }
        .padding(Spacing.md)
        .background(Color.accentSoft, in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
    }
}

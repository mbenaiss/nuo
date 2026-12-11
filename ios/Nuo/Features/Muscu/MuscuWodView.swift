import SwiftUI

/// The words of a WOD on screen: its format, its movements and its score.
enum MuscuWodText {
    /// "AMRAP 12 min", "EMOM 10 min", "Tabata 8 × 20 s / 10 s", "For Time 21-15-9 · cap 15 min".
    static func format(_ wod: MuscuWod) -> String {
        switch wod.kind {
        case .amrap: return String(localized: "AMRAP \(wod.minutes ?? 12) min")
        case .emom:
            return wod.interval == 60 ? String(localized: "EMOM \(wod.intervals) min") : String(localized: "EMOM \(wod.intervals) × \(wod.interval) s")
        case .tabata: return String(localized: "Tabata \(wod.tabataRounds) × \(wod.workSeconds) s / \(wod.restSeconds) s")
        case .fortime:
            let scheme = wod.ladder.map { $0.map(String.init).joined(separator: "-") } ?? String(localized: "\(wod.forTimeRounds) rounds")
            guard let cap = wod.minutes else { return String(localized: "For Time \(scheme)") }
            return String(localized: "For Time \(scheme) · cap \(cap) min")
        case nil: return wod.format
        }
    }

    /// "12", "250 m", "15 cal", "30 s", or nil for max reps.
    static func amount(_ movement: MuscuWodMovement, reps: Int? = nil) -> String? {
        guard let count = reps ?? movement.reps else { return nil }
        guard let unit = movement.unit else { return "\(count)" }
        return "\(count) \(unit)"
    }

    /// "12 Kettlebell swings".
    static func line(_ movement: MuscuWodMovement, reps: Int? = nil) -> String {
        amount(movement, reps: reps).map { "\($0) \(movement.name)" } ?? movement.name
    }

    static func score(_ wod: MuscuWod, _ s: MuscuWodScore) -> String {
        switch wod.kind {
        case .amrap: return String(localized: "\(s.rounds ?? 0) rounds + \(s.reps ?? 0) reps")
        case .emom:
            guard s.laps != nil else { return String(localized: "Intervals not ticked") }
            let tally = wod.emomTally(s)
            let clock = wod.interval == 60 ? String(localized: "\(tally.timed) min on the clock")
                : String(localized: "\(tally.timed) × \(wod.interval) s on the clock")
            guard tally.counted > 0 else { return clock }
            guard tally.timed > 0 else { return String(localized: "\(tally.onTime)/\(tally.counted) intervals on time") }
            return String(localized: "\(tally.onTime)/\(tally.counted) intervals on time (+ \(clock))")
        case .tabata:
            guard let lowest = s.roundReps?.min() else { return String(localized: "Reps not counted") }
            return String(localized: "Lowest round: \(lowest) reps")
        case .fortime:
            if s.finished == true { return MuscuFormat.clock(s.seconds) }
            return String(localized: "Capped: \(s.rounds ?? 0) rounds + \(s.reps ?? 0) reps")
        case nil: return ""
        }
    }

    /// "16 reps more than on 2026-11-17".
    static func comparison(_ wod: MuscuWod, _ score: MuscuWodScore, last: MuscuWodScore) -> String? {
        guard let delta = MuscuWodRun.progress(of: score, over: last, in: wod) else {
            return String(localized: "Last time (\(day(last.day))): \(Self.score(wod, last))")
        }
        let day = day(last.day)
        switch wod.kind {
        case .fortime:
            if delta == 0 { return String(localized: "Same time as on \(day)") }
            return delta > 0 ? String(localized: "\(MuscuFormat.clock(delta)) faster than on \(day)") : String(localized: "\(MuscuFormat.clock(-delta)) slower than on \(day)")
        case .emom:
            if delta == 0 { return String(localized: "As many intervals on time as on \(day)") }
            return delta > 0 ? String(localized: "\(delta) more intervals on time than on \(day)") : String(localized: "\(-delta) fewer intervals on time than on \(day)")
        default:
            if delta == 0 { return String(localized: "Same score as on \(day)") }
            return delta > 0 ? String(localized: "\(delta) reps more than on \(day)") : String(localized: "\(-delta) reps fewer than on \(day)")
        }
    }

    /// "17 Nov" from "2026-11-17".
    static func day(_ day: String) -> String {
        let parts = day.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3, let date = Calendar.current.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])) else { return day }
        return date.formatted(.dateTime.day().month(.abbreviated))
    }
}

// MARK: - Before starting

struct MuscuWodStart: View {
    let store: MuscuWodStore
    let wod: MuscuWod

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.md) {
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    HStack(alignment: .firstTextBaseline) {
                        Text(wod.name).font(.title2.weight(.bold)).foregroundStyle(Color.ink)
                        Spacer()
                        Text(MuscuWodText.format(wod))
                            .font(.footnote.weight(.bold)).foregroundStyle(Color.onInk)
                            .padding(.horizontal, 9).padding(.vertical, 5)
                            .background(Color.inkFill, in: RoundedRectangle(cornerRadius: Radius.xs))
                    }
                    VStack(spacing: 0) {
                        ForEach(Array(wod.movements.enumerated()), id: \.offset) { i, movement in
                            if i > 0 { Divider() }
                            HStack(spacing: Spacing.sm) {
                                Text(wod.ladder.map { $0.map(String.init).joined(separator: "-") } ?? MuscuWodText.amount(movement) ?? String(localized: "max"))
                                    .font(.subheadline.weight(.heavy)).foregroundStyle(Color.accentInk)
                                    .frame(width: 52, alignment: .leading)
                                Text(movement.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                                Spacer()
                                if let load = movement.load { Text(load).font(.footnote).foregroundStyle(Color.text2) }
                            }
                            .frame(minHeight: 40)
                        }
                    }
                    if !wod.note.isEmpty {
                        HStack(alignment: .top, spacing: Spacing.xs) {
                            Image(systemName: "text.bubble").foregroundStyle(Color.accentInk)
                            (Text("Coach's cue. ").bold() + Text(wod.note)).font(.footnote).foregroundStyle(Color.ink)
                        }
                        .padding(CardMetrics.compactPadding)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.canvas, in: RoundedRectangle(cornerRadius: Radius.sm))
                    }
                    if let last = wod.last {
                        Label("Last time (\(MuscuWodText.day(last.day))): \(MuscuWodText.score(wod, last))", systemImage: "clock.arrow.circlepath")
                            .font(.footnote).foregroundStyle(Color.text2)
                    }
                    if wod.watchSteps != nil {
                        Toggle(isOn: Binding(get: { store.sendsToWatch }, set: { store.sendsToWatch = $0 })) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Pace it on the Apple Watch").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                                Text("A HIIT workout goes to the watch's Workout app: start it there.").font(.caption).foregroundStyle(Color.text2)
                            }
                        }
                        .tint(Color.good)
                    }
                }
                .padding(CardMetrics.padding)
                .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.lg))

                let others = store.wods.filter { $0.id != wod.id }
                if !others.isEmpty {
                    Text("Other WODs").font(.headline).foregroundStyle(Color.ink).padding(.top, Spacing.xs)
                    VStack(spacing: 0) {
                        ForEach(others) { other in
                            Button { store.select(other.id) } label: {
                                HStack(spacing: Spacing.sm) {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(other.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                                        Text("\(MuscuWodText.format(other)) · \(other.movements.map(\.name).joined(separator: ", "))")
                                            .font(.caption).foregroundStyle(Color.text2).lineLimit(1)
                                    }
                                    Spacer()
                                    Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Color.text3)
                                }
                                .padding(.horizontal, CardMetrics.rowInset)
                                .padding(.vertical, CardMetrics.compactPadding)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(PressableStyle())
                            if other.id != others.last?.id { Divider().padding(.leading, CardMetrics.rowInset) }
                        }
                    }
                    .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md))
                }
            }
            .padding(Spacing.gutter)
        }
        .safeAreaInset(edge: .bottom) {
            MuscuPrimaryButton(title: String(localized: "Start, 10 s countdown"), symbol: "play.fill") { store.start() }
                .padding(Spacing.gutter)
                .background(Color.canvas)
        }
    }
}

// MARK: - During the WOD

/// The clock screen, dark to be read two meters away with the phone on the floor.
struct MuscuWodRunView: View {
    let store: MuscuWodStore
    let wod: MuscuWod
    let run: MuscuWodRun
    @State private var confirmsAbandon = false

    private static let ground = Color(red: 0.07, green: 0.07, blue: 0.08)
    static let panel = Color(red: 0.12, green: 0.12, blue: 0.13)
    static let orange = Color(red: 1, green: 0.42, blue: 0.17)
    static let green = Color(red: 0.24, green: 0.84, blue: 0.55)
    static let blue = Color(red: 0.35, green: 0.66, blue: 1)
    static let dim = Color(white: 0.66)

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.2)) { context in
            let phase = run.phase(of: wod, at: context.date)
            VStack(spacing: 0) {
                header
                switch phase {
                case let .countdown(left):
                    countdown(left)
                case .over:
                    over
                default:
                    content(phase, now: context.date)
                }
            }
        }
        .foregroundStyle(.white)
        .background(Self.ground.ignoresSafeArea())
        .environment(\.colorScheme, .dark)
        .toolbar(.hidden, for: .navigationBar)
        .onAppear { store.tick() }
        .confirmationDialog("Abandon this WOD?", isPresented: $confirmsAbandon, titleVisibility: .visible) {
            Button("Abandon without saving", role: .destructive) { store.abandon() }
        }
    }

    private var header: some View {
        HStack(spacing: Spacing.sm) {
            Menu {
                Button { store.finish() } label: { Label("Finish now", systemImage: "flag.checkered") }
                Button(role: .destructive) { confirmsAbandon = true } label: { Label("Abandon", systemImage: "trash") }
            } label: {
                Image(systemName: "ellipsis").frame(width: 44, height: 44)
            }
            .accessibilityLabel("Options")
            VStack(spacing: 1) {
                Text(wod.name).font(.subheadline.weight(.bold))
                Text(MuscuWodText.format(wod)).font(.caption).foregroundStyle(Self.dim)
            }
            .frame(maxWidth: .infinity)
            Button {
                if run.isPaused { store.resume() } else { store.pause() }
            } label: {
                Image(systemName: run.isPaused ? "play.fill" : "pause.fill")
                    .frame(width: 44, height: 44)
                    .background(Self.panel, in: Circle())
            }
            .accessibilityLabel(run.isPaused ? "Resume" : "Pause")
        }
        .padding(.horizontal, Spacing.gutter)
        .padding(.top, Spacing.xs)
    }

    private func countdown(_ left: TimeInterval) -> some View {
        VStack(spacing: Spacing.md) {
            Spacer()
            Text("Get in place").font(.title3.weight(.semibold)).foregroundStyle(Self.dim)
            Text("\(Int(left.rounded(.up)))").font(.system(size: 140, weight: .heavy, design: .rounded)).monospacedDigit()
            Text(MuscuWodText.line(wod.movements[0], reps: wod.kind == .fortime ? wod.reps(of: 0, round: 0) : nil))
                .font(.title3.weight(.bold)).multilineTextAlignment(.center)
            Spacer()
            watchLine
        }
        .padding(Spacing.gutter)
    }

    private var over: some View {
        VStack(spacing: Spacing.md) {
            Spacer()
            Image(systemName: "flag.checkered").font(.system(size: 56))
            Text("Time's up").font(.largeTitle.weight(.heavy))
            Spacer()
            bigButton(String(localized: "See the score"), symbol: "checkmark") { store.finish() }
        }
        .padding(Spacing.gutter)
    }

    @ViewBuilder
    private func content(_ phase: MuscuWodRun.Phase, now: Date) -> some View {
        switch phase {
        case let .amrap(left): amrap(left: left, now: now)
        case let .emom(index, left): emom(index: index, left: left, now: now)
        case let .tabata(round, work, left): tabata(round: round, work: work, left: left)
        case let .fortime(elapsed, capLeft): fortime(elapsed: elapsed, capLeft: capLeft)
        default: EmptyView()
        }
    }

    // MARK: AMRAP

    private func amrap(left: TimeInterval, now: Date) -> some View {
        let run = self.run.settled(wod, at: now)
        let total = wod.duration ?? 1
        let roundStart = run.roundEnds.last ?? 0
        return VStack(spacing: Spacing.md) {
            VStack(spacing: 4) {
                bigClock(left)
                Text("left of \(MuscuFormat.clock(Int(total)))").font(.subheadline).foregroundStyle(Self.dim)
                ProgressView(value: min(1, max(0, 1 - left / total))).tint(Self.orange)
            }
            HStack(spacing: Spacing.sm) {
                tile(String(localized: "Complete rounds"), "\(run.round)")
                tile(String(localized: "Round \(run.round + 1) for"), MuscuFormat.clock(Int(max(0, run.elapsed(at: now) - roundStart))))
            }
            ScrollView {
                VStack(spacing: Spacing.xs) {
                    ForEach(Array(wod.movements.enumerated()), id: \.offset) { i, movement in
                        movementRow(MuscuWodText.line(movement), detail: movement.load, done: i < run.movement, current: i == run.movement)
                    }
                    laps
                }
            }
            HStack(spacing: Spacing.sm) {
                secondaryButton(String(localized: "+1 round")) { store.completeRound() }
                if let seconds = wod.timedSeconds(of: run.movement) {
                    timedLabel(wod.movement(at: run.movement), left: (run.movementStart ?? 0) + TimeInterval(seconds) - run.elapsed(at: now))
                } else {
                    bigButton(String(localized: "\(wod.movement(at: run.movement).name) done"), symbol: "checkmark") { store.completeMovement() }
                }
            }
        }
        .padding(Spacing.gutter)
    }

    // MARK: EMOM

    private func emom(index: Int, left: TimeInterval, now: Date) -> some View {
        let done = index < run.intervalTimes.count ? run.intervalTimes[index] : nil
        let movement = wod.movement(at: index)
        let timed = wod.isTimedInterval(index)
        let resting = done != nil || movement.isRest
        return VStack(spacing: Spacing.md) {
            Text("Interval \(index + 1) of \(wod.intervals)").font(.subheadline.weight(.semibold)).foregroundStyle(Self.dim)
            ZStack {
                Circle().stroke(Self.panel, lineWidth: 14)
                Circle()
                    .trim(from: 0, to: min(1, max(0, left / TimeInterval(wod.interval))))
                    .stroke(resting ? Self.blue : Self.orange, style: StrokeStyle(lineWidth: 14, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                VStack(spacing: 2) {
                    Text(resting ? String(localized: "REST") : String(localized: "GO"))
                        .font(.footnote.weight(.heavy)).tracking(1.5).foregroundStyle(resting ? Self.blue : Self.orange)
                    bigClock(left, size: 72)
                }
            }
            .frame(width: 230, height: 230)
            VStack(alignment: .leading, spacing: 4) {
                if let done {
                    HStack {
                        Label("Done in \(MuscuFormat.clock(Int(done.rounded())))", systemImage: "checkmark").font(.headline)
                        Spacer()
                        Button("Undo") { store.unmarkInterval(index) }.buttonStyle(.bordered)
                    }
                    Text("Next: \(MuscuWodText.line(wod.movement(at: index + 1)))").font(.subheadline).foregroundStyle(Self.dim)
                } else {
                    Text(MuscuWodText.line(movement)).font(.title2.weight(.heavy))
                    if let load = movement.load { Text(load).font(.subheadline).foregroundStyle(Self.dim) }
                    if timed { Text("Ticked by itself at the end of the interval").font(.subheadline).foregroundStyle(Self.dim) }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(CardMetrics.padding)
            .background(Self.panel, in: RoundedRectangle(cornerRadius: Radius.lg))
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 5), spacing: 6) {
                ForEach(0..<wod.intervals, id: \.self) { i in
                    let time = run.intervalTime(i, of: wod, at: now)
                    VStack(spacing: 1) {
                        Text("\(i + 1)").font(.caption2).foregroundStyle(Self.dim)
                        Text(time.map { MuscuFormat.clock(Int($0.rounded())) } ?? (i < index ? "×" : " "))
                            .font(.footnote.weight(.bold)).monospacedDigit()
                    }
                    .frame(maxWidth: .infinity, minHeight: 40)
                    .background(time != nil ? Self.green.opacity(0.22) : i < index ? Self.orange.opacity(0.25) : Self.panel,
                                in: RoundedRectangle(cornerRadius: 10))
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(i == index ? Self.blue : .clear, lineWidth: 1.5))
                }
            }
            Spacer(minLength: 0)
            if timed {
                timedLabel(movement, left: left)
            } else {
                bigButton(String(localized: "Interval done"), symbol: "checkmark") { store.markInterval() }
                    .disabled(done != nil)
                    .opacity(done != nil ? 0.4 : 1)
            }
        }
        .padding(Spacing.gutter)
    }

    // MARK: Tabata

    private func tabata(round: Int, work: Bool, left: TimeInterval) -> some View {
        let movement = wod.movement(at: round)
        let reps = round < run.roundReps.count ? run.roundReps[round] : 0
        return VStack(spacing: Spacing.md) {
            VStack(spacing: 4) {
                Text(work ? String(localized: "WORK") : String(localized: "REST")).font(.subheadline.weight(.heavy)).tracking(2)
                bigClock(left, size: 120)
                Text(work ? movement.name : String(localized: "Next: \(wod.movement(at: round + 1).name)")).font(.title2.weight(.heavy))
                Text("Round \(round + 1) of \(wod.tabataRounds)").font(.subheadline.weight(.semibold))
            }
            .foregroundStyle(Color(red: 0.04, green: 0.14, blue: 0.09))
            .frame(maxWidth: .infinity)
            .padding(.vertical, Spacing.lg)
            .background(work ? Self.green : Self.blue, in: RoundedRectangle(cornerRadius: 28))
            HStack(spacing: 6) {
                ForEach(0..<wod.tabataRounds, id: \.self) { i in
                    Capsule().fill(i < round ? Color.white : i == round ? (work ? Self.green : Self.blue) : Self.panel).frame(height: 8)
                }
            }
            VStack(spacing: Spacing.sm) {
                HStack {
                    Text("Reps this round").font(.subheadline).foregroundStyle(Self.dim)
                    Spacer()
                    let lowest = run.roundReps.prefix(round).min()
                    if let lowest { Text("lowest round: \(lowest)").font(.footnote).foregroundStyle(Self.dim) }
                }
                HStack {
                    Button { store.setRoundReps(reps - 1, round: round) } label: {
                        Image(systemName: "minus").font(.title2.weight(.semibold)).frame(width: 64, height: 56)
                            .background(Color(white: 0.2), in: RoundedRectangle(cornerRadius: 14))
                    }
                    .accessibilityLabel("One rep less")
                    Spacer()
                    Text("\(reps)").font(.system(size: 48, weight: .heavy, design: .rounded)).monospacedDigit()
                    Spacer()
                    Button { store.setRoundReps(reps + 1, round: round) } label: {
                        Text(verbatim: "+1").font(.title2.weight(.heavy)).foregroundStyle(Self.ground).frame(width: 96, height: 56)
                            .background(Color.white, in: RoundedRectangle(cornerRadius: 14))
                    }
                    .accessibilityLabel("One rep more")
                }
            }
            .padding(CardMetrics.padding)
            .background(Self.panel, in: RoundedRectangle(cornerRadius: Radius.lg))
            Spacer(minLength: 0)
            watchLine
        }
        .padding(Spacing.gutter)
    }

    // MARK: For Time

    private func fortime(elapsed: TimeInterval, capLeft: TimeInterval?) -> some View {
        let index = min(run.movement, wod.movements.count - 1)
        let target = wod.reps(of: index, round: run.round)
        let current = wod.movements[index]
        return VStack(spacing: Spacing.md) {
            VStack(spacing: 4) {
                bigClock(elapsed)
                if let capLeft { Text("\(MuscuFormat.clock(Int(capLeft.rounded(.up)))) left before the cap").font(.subheadline).foregroundStyle(Self.dim) }
            }
            ScrollView {
                VStack(spacing: Spacing.xs) {
                    ForEach(0..<wod.forTimeRounds, id: \.self) { round in
                        ForEach(Array(wod.movements.enumerated()), id: \.offset) { i, movement in
                            let step = round * wod.movements.count + i
                            let position = run.round * wod.movements.count + run.movement
                            if step == position {
                                currentStep(movement, target: target)
                            } else {
                                movementRow(MuscuWodText.line(movement, reps: wod.reps(of: i, round: round)),
                                            detail: step < run.stepTimes.count ? MuscuFormat.clock(Int(run.stepTimes[step].rounded())) : movement.load,
                                            done: step < position, current: false)
                            }
                        }
                    }
                }
            }
            HStack(spacing: Spacing.sm) {
                secondaryButton("+1") { store.addRep() }
                bigButton(String(localized: "\(MuscuWodText.line(current, reps: target)) done"), symbol: "checkmark") { store.completeMovement() }
            }
        }
        .padding(Spacing.gutter)
    }

    private func currentStep(_ movement: MuscuWodMovement, target: Int?) -> some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            HStack(alignment: .firstTextBaseline) {
                Text(MuscuWodText.line(movement, reps: target)).font(.title3.weight(.heavy))
                Spacer()
                Text("under way").font(.footnote.weight(.bold))
            }
            if let target, target > 0 {
                HStack(spacing: Spacing.sm) {
                    ProgressView(value: Double(run.currentReps), total: Double(target)).tint(Self.ground)
                    Text(verbatim: "\(run.currentReps) / \(target)").font(.subheadline.weight(.heavy)).monospacedDigit()
                }
            }
        }
        .foregroundStyle(Self.ground)
        .padding(CardMetrics.padding)
        .background(Self.orange, in: RoundedRectangle(cornerRadius: Radius.md))
    }

    // MARK: Pieces

    private func bigClock(_ seconds: TimeInterval, size: CGFloat = 104) -> some View {
        Text(MuscuFormat.clock(Int(seconds.rounded(.up))))
            .font(.system(size: size, weight: .heavy, design: .rounded))
            .monospacedDigit()
            .minimumScaleFactor(0.5)
            .lineLimit(1)
    }

    private func tile(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label).font(.caption).foregroundStyle(Self.dim)
            Text(value).font(.system(size: 30, weight: .heavy, design: .rounded)).monospacedDigit()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(CardMetrics.compactPadding)
        .background(Self.panel, in: RoundedRectangle(cornerRadius: Radius.md))
    }

    private func movementRow(_ text: String, detail: String?, done: Bool, current: Bool) -> some View {
        HStack(spacing: Spacing.sm) {
            Image(systemName: done ? "checkmark" : current ? "circle.fill" : "circle")
                .font(.caption.weight(.bold))
                .foregroundStyle(done ? Self.green : current ? Self.ground : Self.dim)
                .frame(width: 18)
            Text(text).font(current ? .headline.weight(.heavy) : .body.weight(.semibold)).strikethrough(done)
            Spacer()
            if let detail { Text(detail).font(.footnote.weight(.semibold)).monospacedDigit() }
        }
        .foregroundStyle(current ? Self.ground : done ? Self.dim : .white)
        .padding(.horizontal, CardMetrics.rowInset)
        .frame(minHeight: current ? 52 : 44)
        .background(current ? Self.orange : Self.panel, in: RoundedRectangle(cornerRadius: Radius.sm))
    }

    @ViewBuilder
    private var laps: some View {
        let laps = run.laps
        if !laps.isEmpty || store.watch != .idle {
            HStack(spacing: 6) {
                ForEach(Array(laps.suffix(5).enumerated()), id: \.offset) { i, lap in
                    Text(verbatim: "T\(laps.count - min(laps.count, 5) + i + 1) \(MuscuFormat.clock(lap))")
                        .font(.caption.weight(.semibold)).monospacedDigit()
                        .padding(.horizontal, 8).padding(.vertical, 5)
                        .background(Self.panel, in: RoundedRectangle(cornerRadius: 8))
                }
                Spacer(minLength: 0)
            }
            .foregroundStyle(Self.dim)
            watchLine
        }
    }

    @ViewBuilder
    private var watchLine: some View {
        switch store.watch {
        case .idle: EmptyView()
        case .sending:
            Label("Sending to the watch…", systemImage: "applewatch").font(.footnote).foregroundStyle(Self.dim)
        case .sent:
            Label("On the watch: start « \(wod.name) » in Workout", systemImage: "applewatch").font(.footnote).foregroundStyle(Self.dim)
        case let .failed(message):
            Label(message, systemImage: "applewatch.slash").font(.footnote).foregroundStyle(Self.orange)
        }
    }

    private func bigButton(_ title: String, symbol: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: symbol)
                .font(.headline.weight(.heavy))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .foregroundStyle(Self.ground)
                .frame(maxWidth: .infinity)
                .frame(height: 64)
                .background(Color.white, in: RoundedRectangle(cornerRadius: 18))
        }
        .buttonStyle(PressableStyle())
        .disabled(run.isPaused)
    }

    /// Where the button would be, for a movement the clock ticks off: nothing to tap, the seconds it has left.
    private func timedLabel(_ movement: MuscuWodMovement, left: TimeInterval) -> some View {
        let tint = movement.isRest ? Self.blue : Self.orange
        return HStack(spacing: Spacing.sm) {
            Label(movement.isRest ? String(localized: "Rest") : String(localized: "Under way"), systemImage: movement.isRest ? "pause.fill" : "timer")
            Spacer(minLength: 0)
            Text(verbatim: MuscuFormat.clock(Int(max(0, left).rounded(.up)))).monospacedDigit()
        }
        .font(.headline.weight(.heavy))
        .foregroundStyle(tint)
        .padding(.horizontal, Spacing.md)
        .frame(maxWidth: .infinity)
        .frame(height: 64)
        .background(tint.opacity(0.16), in: RoundedRectangle(cornerRadius: 18))
        .accessibilityElement(children: .combine)
    }

    private func secondaryButton(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.headline)
                .padding(.horizontal, Spacing.md)
                .frame(height: 64)
                .background(Color(white: 0.17), in: RoundedRectangle(cornerRadius: 18))
        }
        .buttonStyle(PressableStyle())
        .disabled(run.isPaused)
    }
}

// MARK: - Score

struct MuscuWodRecap: View {
    let store: MuscuWodStore
    let wod: MuscuWod
    let run: MuscuWodRun
    let onClose: () -> Void
    @State private var health: MuscuHealthFigures?

    var body: some View {
        let body = run.resultBody(of: wod)
        Group {
            if run.uploaded {
                VStack(spacing: Spacing.md) {
                    Spacer()
                    Image(systemName: "checkmark.circle.fill").font(.system(size: 56)).foregroundStyle(Color.good)
                    Text("Saved for the Coach").font(.title3.weight(.bold)).foregroundStyle(Color.ink)
                    Text("\(wod.name) · \(MuscuWodText.score(wod, body.score))").font(.subheadline).foregroundStyle(Color.text2)
                    Spacer()
                    MuscuPrimaryButton(title: String(localized: "Close"), symbol: "checkmark", action: onClose)
                }
                .padding(Spacing.gutter)
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: Spacing.md) {
                        VStack(alignment: .leading, spacing: Spacing.xs) {
                            Kicker(text: String(localized: "WOD finished"), symbol: "flag.checkered", tint: Color.good)
                            Text(wod.name).font(.title2.weight(.bold)).foregroundStyle(Color.ink)
                            Text("\(MuscuWodText.format(wod)) · \(run.startsAt.formatted(.dateTime.weekday(.wide).day().month().hour().minute()))")
                                .font(.subheadline).foregroundStyle(Color.text2)
                        }
                        scoreCard(body)
                        Picker("Version", selection: Binding(get: { run.rx }, set: { store.setRx($0) })) {
                            Text("Rx, as written").tag(true)
                            Text("Scaled").tag(false)
                        }
                        .pickerStyle(.segmented)
                        if let health { healthCard(health) }
                        partialCard
                        rpeCard
                        uploadStatus
                    }
                    .padding(Spacing.gutter)
                }
                .safeAreaInset(edge: .bottom) {
                    VStack(spacing: Spacing.xs) {
                        MuscuPrimaryButton(title: String(localized: "Save for the Coach"), symbol: "checkmark") {
                            Task { await store.send() }
                        }
                        .disabled(store.upload == .sending)
                        Text("The Coach gets the score, the round times and the effort. The watch's figures stay on this iPhone.")
                            .font(.caption).foregroundStyle(Color.text2).multilineTextAlignment(.center)
                    }
                    .padding(Spacing.gutter)
                    .background(Color.canvas)
                }
            }
        }
        .task {
            health = await MuscuHealth.figures(from: run.startsAt, to: run.endedAt ?? .now)
        }
    }

    private func scoreCard(_ body: MuscuWodResultBody) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text("Your score").font(.caption).foregroundStyle(Color.onInk.opacity(0.7))
            Text(MuscuWodText.score(wod, body.score)).font(.system(size: 34, weight: .heavy, design: .rounded)).foregroundStyle(Color.onInk)
            if let last = wod.last, let line = MuscuWodText.comparison(wod, body.score, last: last) {
                Text(line).font(.footnote).foregroundStyle(Color.onInk.opacity(0.85))
            }
            let chips = lapChips(body)
            if !chips.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(Array(chips.enumerated()), id: \.offset) { _, chip in
                            Text(verbatim: chip).font(.caption.weight(.semibold)).monospacedDigit()
                                .foregroundStyle(Color.onInk)
                                .padding(.horizontal, 8).padding(.vertical, 5)
                                .background(Color.onInk.opacity(0.14), in: RoundedRectangle(cornerRadius: 8))
                        }
                    }
                }
            }
        }
        .padding(CardMetrics.padding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.inkFill, in: RoundedRectangle(cornerRadius: Radius.lg))
    }

    private func lapChips(_ body: MuscuWodResultBody) -> [String] {
        switch wod.kind {
        case .emom: (body.laps ?? []).enumerated().map { i, lap in "\(i + 1) · \(lap.map(MuscuFormat.clock) ?? "×")" }
        case .tabata: (body.roundReps ?? []).enumerated().map { i, reps in "R\(i + 1) · \(reps)" }
        default: (body.laps ?? []).enumerated().map { i, lap in "T\(i + 1) \(lap.map(MuscuFormat.clock) ?? "")" }
        }
    }

    /// The round under way when the clock ran out: its reps can be corrected.
    @ViewBuilder
    private var partialCard: some View {
        if wod.kind == .amrap || (wod.kind == .fortime && !run.isForTimeComplete(wod)) {
            let rounds = run.reportedRounds
            let reps = run.reportedPartialReps(of: wod)
            VStack(alignment: .leading, spacing: Spacing.sm) {
                Text("Counted from the movements ticked; adjust if needed.").font(.caption).foregroundStyle(Color.text2)
                stepper(String(localized: "Complete rounds"), value: rounds, less: String(localized: "One round less"), more: String(localized: "One round more")) {
                    store.setRounds($0)
                }
                Divider()
                stepper(String(localized: "Reps of the last round"), value: reps, less: String(localized: "One rep less"), more: String(localized: "One rep more")) {
                    store.setPartialReps($0)
                }
            }
            .padding(CardMetrics.padding)
            .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md))
        }
    }

    private func stepper(_ label: String, value: Int, less: String, more: String, set: @escaping (Int) -> Void) -> some View {
        HStack(spacing: Spacing.sm) {
            Text(label).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
            Spacer()
            HStack(spacing: 0) {
                Button { set(value - 1) } label: { Image(systemName: "minus").frame(width: 40, height: 40) }
                    .accessibilityLabel(less)
                Text("\(value)").font(.title3.weight(.semibold).monospacedDigit()).frame(minWidth: 40)
                Button { set(value + 1) } label: { Image(systemName: "plus").frame(width: 40, height: 40) }
                    .accessibilityLabel(more)
            }
            .foregroundStyle(Color.ink)
            .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.xs))
        }
    }

    private var rpeCard: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text("Effort felt").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
            HStack(spacing: 4) {
                ForEach(1...10, id: \.self) { value in
                    Button {
                        Haptics.selection()
                        store.setRpe(run.rpe == value ? nil : value)
                    } label: {
                        Text("\(value)")
                            .font(.subheadline.weight(run.rpe == value ? .heavy : .semibold))
                            .foregroundStyle(run.rpe == value ? Color.onInk : Color.ink)
                            .frame(maxWidth: .infinity, minHeight: 40)
                            .background(run.rpe == value ? Color.inkFill : Color.chip, in: RoundedRectangle(cornerRadius: 8))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(run.rpe == value ? .isSelected : [])
                }
            }
        }
        .padding(CardMetrics.padding)
        .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md))
    }

    private func healthCard(_ figures: MuscuHealthFigures) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Label("Apple Health", systemImage: "heart.fill").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                .symbolRenderingMode(.multicolor)
            TileGrid(minimum: 70) {
                StatTile(label: String(localized: "Duration"), value: MuscuFormat.clock(figures.seconds), unit: "")
                if let avg = figures.averageHeartRate { StatTile(label: String(localized: "Avg HR"), value: "\(avg)", unit: "bpm") }
                if let max = figures.maxHeartRate { StatTile(label: String(localized: "Max HR"), value: "\(max)", unit: "bpm") }
                if let kcal = figures.activeKcal { StatTile(label: String(localized: "Active"), value: "\(kcal)", unit: "kcal") }
            }
            Text("Read from Health on this iPhone, not sent.").font(.caption2).foregroundStyle(Color.text2)
        }
        .padding(CardMetrics.padding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md))
    }

    @ViewBuilder
    private var uploadStatus: some View {
        if store.upload == .sending {
            Label("Saving for the Coach…", systemImage: "arrow.up.circle").foregroundStyle(Color.text2)
        } else if case let .failed(message) = store.upload {
            VStack(alignment: .leading, spacing: Spacing.xs) {
                Label("Not sent to the Coach yet", systemImage: "exclamationmark.triangle.fill").foregroundStyle(Color.bad)
                Text(message).font(.caption).foregroundStyle(Color.text2)
                // The gym's network may be down for the rest of the day: the score goes at the next opening.
                Button("Send it later", action: onClose)
                    .font(.subheadline.weight(.semibold))
                    .tint(Color.accentInk)
            }
        }
    }
}

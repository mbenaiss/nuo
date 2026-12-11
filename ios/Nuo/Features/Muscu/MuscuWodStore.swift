import AudioToolbox
import Foundation
import Observation
import UIKit
import UserNotifications

/// The WOD tab of the Muscu screen: the Coach's timed workouts (from the same `GET /api/muscu` as the sessions), the
/// run under way saved after every action, its beeps and haptics, the Apple Watch plan, and the score sent at the end.
@MainActor
@Observable
final class MuscuWodStore {
    static let shared = MuscuWodStore()

    enum WatchStatus: Equatable {
        case idle, sending, sent, failed(String)
    }

    private(set) var run: MuscuWodRun?
    private(set) var selectedId: Int?
    private(set) var upload: MuscuStore.Upload = .idle
    private(set) var watch: WatchStatus = .idle
    /// The Muscu screen shows the WOD tab rather than the gym sessions.
    var showsWods = false
    var sendsToWatch: Bool {
        didSet { defaults.set(sendsToWatch, forKey: Keys.watch) }
    }

    @ObservationIgnored private var api: (any NuoMuscuAPI)?
    @ObservationIgnored private var cueTask: Task<Void, Never>?
    @ObservationIgnored private let defaults = UserDefaults.standard
    @ObservationIgnored private var keepsAwake = false

    private enum Keys {
        static let run = "muscu.wodRun"
        static let pending = "muscu.wodPending"
        static let watch = "muscu.wodWatch"
    }

    private static let endNotification = "muscu.wodEnd"
    /// Played with the haptic: a tick for the last seconds, a beep when the phase changes. System sounds mix with the
    /// user's music and follow the silent switch, which the haptic doesn't.
    private static let tick: SystemSoundID = 1103
    private static let beep: SystemSoundID = 1052

    private init() {
        sendsToWatch = defaults.bool(forKey: Keys.watch)
        catalogChanged()
    }

    var available: Bool { MuscuStore.shared.has(.wods) }

    /// The WODs this version can run.
    var wods: [MuscuWod] { (MuscuStore.shared.catalog?.wods ?? []).filter { $0.kind != nil } }

    /// The WOD on screen: the run's, else the one picked, else the newest.
    var wod: MuscuWod? {
        let id = run?.wodId ?? selectedId
        return wods.first { $0.id == id } ?? wods.first
    }

    func attach(_ api: any NuoAPI) {
        self.api = api as? any NuoMuscuAPI
    }

    /// A new list from the gateway: a saved run comes back once its WOD is known, and a score left unsent goes.
    func catalogChanged() {
        WatchSync.shared.pushWods(wods.compactMap(\.intervalPlan))
        if run == nil {
            run = MuscuWodRun.restore(defaults.data(forKey: Keys.run), wods: wods, now: .now)
            if run == nil, !wods.isEmpty { defaults.removeObject(forKey: Keys.run) }
            changed(save: false)
        }
        Task { await sendPending() }
    }

    func select(_ id: Int) {
        guard run == nil else { return }
        Haptics.selection()
        selectedId = id
    }

    /// `nuo://muscu/wod/<id>` from the Coach.
    func show(wodId: Int) {
        guard run == nil else { return }
        selectedId = wodId
        showsWods = true
    }

    // MARK: - Run

    func start() {
        guard let wod, run == nil else { return }
        Haptics.send()
        var started = MuscuWodRun(wod: wod, now: .now)
        upload = .idle
        watch = .idle
        run = started
        changed()
        guard sendsToWatch else { return }
        watch = .sending
        Task {
            do {
                let plan = try await MuscuWodWatch.schedule(wod)
                watch = .sent
                guard self.run?.id == started.id else { return await MuscuWodWatch.remove(plan) }
                started = self.run ?? started
                started.watchPlan = plan
                self.run = started
                changed()
            } catch {
                watch = .failed(error.localizedDescription)
            }
        }
    }

    func completeMovement() { act { run, wod, now in run.completeMovement(wod, now: now) } }
    func completeRound() { act { run, wod, now in run.completeRound(wod, now: now) } }
    func addRep() { act(haptic: false) { run, wod, now in run.addRep(wod, now: now) } }
    func markInterval() { act { run, wod, now in run.markInterval(wod, now: now) } }
    func unmarkInterval(_ index: Int) { act { run, _, _ in run.unmarkInterval(index) } }
    func setRoundReps(_ reps: Int, round: Int) { act(haptic: false) { run, _, _ in run.setRoundReps(reps, round: round) } }
    func pause() { act { run, _, now in run.pause(now: now) } }
    func resume() { act { run, _, now in run.resume(now: now) } }

    func finish() {
        // Stopped before the clock started: nothing was done, so nothing is logged.
        if let run, run.elapsed(at: .now) < 0 { return abandon() }
        act(haptic: false) { run, wod, now in run.finish(wod, now: now) }
        Haptics.success()
    }

    func setRounds(_ rounds: Int) { act(haptic: false) { run, _, _ in run.roundsOverride = max(0, min(rounds, 500)) } }
    func setPartialReps(_ reps: Int) { act(haptic: false) { run, _, _ in run.partialReps = max(0, min(reps, 5000)) } }
    func setRx(_ rx: Bool) { act(haptic: false) { run, _, _ in run.rx = rx } }
    func setRpe(_ rpe: Int?) { act(haptic: false) { run, _, _ in run.rpe = rpe } }

    /// The clock ran out while nothing was watching it (the app in the background): the run ends where it should, and
    /// the timed movements that ran out meanwhile are moved past.
    func tick() {
        guard let run, let wod, !run.isFinished else { return }
        if run.isOver(wod, at: .now) { return finish() }
        act(haptic: false) { run, wod, now in run.settle(wod, now: now) }
    }

    /// Leaves without logging.
    func abandon() {
        if let plan = run?.watchPlan { Task { await MuscuWodWatch.remove(plan) } }
        run = nil
        upload = .idle
        watch = .idle
        changed()
    }

    /// Closes the recap; a score the gateway has not taken yet is kept to be sent later.
    func close() {
        guard let run, run.isFinished, let wod else { return }
        if !run.uploaded, let data = try? JSONEncoder().encode(run.resultBody(of: wod)) { defaults.set(data, forKey: Keys.pending) }
        abandon()
    }

    /// « Save »: the score goes to the Coach's log as a workout.
    func send() async {
        guard var run, let wod, run.isFinished, !run.uploaded, upload != .sending else { return }
        guard let api else {
            upload = .failed(String(localized: "This gateway doesn't have the Gym screen."))
            return
        }
        upload = .sending
        do {
            _ = try await api.finishWod(run.resultBody(of: wod))
            run.uploaded = true
            if self.run?.id == run.id { self.run = run }
            upload = .sent
            changed()
        } catch {
            upload = .failed(error.localizedDescription)
        }
    }

    private func sendPending() async {
        guard let api, let data = defaults.data(forKey: Keys.pending),
              let body = try? JSONDecoder().decode(MuscuWodResultBody.self, from: data) else { return }
        // The run id makes a second send of the same score harmless.
        if (try? await api.finishWod(body)) != nil { defaults.removeObject(forKey: Keys.pending) }
    }

    // MARK: - App lifecycle

    /// In the background the beeps stop: the end of the clock comes as a notification instead.
    func scenePhaseChanged(active: Bool) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [Self.endNotification])
        if active {
            tick()
            armCues()
            return
        }
        guard let run, let wod, !run.isFinished, !run.isPaused, let duration = wod.duration else { return }
        let left = run.date(ofElapsed: duration).timeIntervalSinceNow
        guard left > 1 else { return }
        let content = UNMutableNotificationContent()
        content.title = String(localized: "Time's up")
        content.body = wod.name
        content.sound = .default
        content.userInfo = ["url": "nuo://muscu"]
        center.add(UNNotificationRequest(identifier: Self.endNotification, content: content,
                                         trigger: UNTimeIntervalNotificationTrigger(timeInterval: left, repeats: false)))
    }

    // MARK: - Internals

    private func act(haptic: Bool = true, _ change: (inout MuscuWodRun, MuscuWod, Date) -> Void) {
        guard var run, let wod = wods.first(where: { $0.id == run.wodId }) else { return }
        let before = run
        let now = Date.now
        run.settle(wod, now: now)
        change(&run, wod, now)
        guard run != before else { return }
        self.run = run
        if haptic { Haptics.tap() }
        changed()
    }

    private func changed(save: Bool = true) {
        if save {
            if let run, let data = try? JSONEncoder().encode(run) { defaults.set(data, forKey: Keys.run) } else { defaults.removeObject(forKey: Keys.run) }
        }
        let awake = run.map { !$0.isFinished } ?? false
        if awake != keepsAwake {
            keepsAwake = awake
            UIApplication.shared.isIdleTimerDisabled = awake
        }
        armCues()
    }

    /// Sleeps until the next beep, plays it, and ends the run when the clock runs out.
    private func armCues() {
        cueTask?.cancel()
        guard let run, let wod = wods.first(where: { $0.id == run.wodId }), let cue = run.nextCue(of: wod, after: .now) else { return }
        let at = run.date(ofElapsed: cue.at)
        cueTask = Task { [weak self] in
            let wait = at.timeIntervalSinceNow
            if wait > 0.3 {
                try? await Task.sleep(for: .seconds(wait - 0.3))
                Haptics.prepare()
            }
            let left = at.timeIntervalSinceNow
            if left > 0 { try? await Task.sleep(for: .seconds(left)) }
            guard !Task.isCancelled, let self, self.run?.id == run.id else { return }
            if cue.strong {
                AudioServicesPlaySystemSound(Self.beep)
                Haptics.success()
            } else {
                AudioServicesPlaySystemSound(Self.tick)
                Haptics.send()
            }
            if let duration = wod.duration, cue.at >= duration {
                self.finish()
            } else {
                self.tick()
                self.armCues()
            }
        }
    }
}

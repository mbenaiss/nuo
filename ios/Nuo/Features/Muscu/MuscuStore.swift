import Foundation
import Observation
import UIKit
import UserNotifications

protocol NuoMuscuAPI: Sendable {
    func muscu() async throws -> MuscuCatalog
    func finishMuscu(_ body: MuscuFinishedBody) async throws -> MuscuLogged
    func searchMuscu(_ query: String) async throws -> MuscuSearchResult
    func muscuWorkouts(day: String) async throws -> MuscuDayWorkouts
    func finishWod(_ body: MuscuWodResultBody) async throws -> MuscuLogged
}

extension NuoClient: NuoMuscuAPI {
    func muscu() async throws -> MuscuCatalog { try await request("GET", "/api/muscu") }

    func finishMuscu(_ body: MuscuFinishedBody) async throws -> MuscuLogged {
        try await request("POST", "/api/muscu/sessions", body: body)
    }

    func searchMuscu(_ query: String) async throws -> MuscuSearchResult {
        var items = URLComponents()
        items.queryItems = [URLQueryItem(name: "q", value: query)]
        return try await request("GET", "/api/muscu/exercises?\(items.percentEncodedQuery ?? "")")
    }

    func muscuWorkouts(day: String) async throws -> MuscuDayWorkouts {
        try await request("GET", "/api/muscu/workouts?day=\(day)")
    }

    func finishWod(_ body: MuscuWodResultBody) async throws -> MuscuLogged {
        try await request("POST", "/api/muscu/wods/results", body: body)
    }
}

/// The Muscu screen: the Coach's sessions from the gateway, the run in progress (saved after every action), the rest
/// timer with its haptic, lock screen activity, watch countdown and notification, and the log sent at the end.
@MainActor
@Observable
final class MuscuStore {
    static let shared = MuscuStore()

    enum Upload: Equatable {
        case idle, sending, sent, failed(String)
    }

    private(set) var catalog: MuscuCatalog?
    private(set) var loadError: String?
    private(set) var loading = false
    /// The session shown before starting; the run's own once started.
    private(set) var selectedId: Int?
    private(set) var run: MuscuRun?
    /// A rest started from the Coach's chat with no session under way.
    private(set) var freeRest: MuscuFreeRest?
    private(set) var upload: Upload = .idle
    private(set) var loads = MuscuLoads()
    /// The exercise « Machine taken » or « Ask the Coach » was opened from: what a Coach's `nuo://muscu/use/…` replaces.
    private(set) var replaceTarget: (block: Int, exercise: Int)?

    @ObservationIgnored private var api: (any NuoMuscuAPI)?
    @ObservationIgnored private var restAlarm: Task<Void, Never>?
    @ObservationIgnored private let defaults = UserDefaults.standard
    @ObservationIgnored private let activity = MuscuActivity()
    @ObservationIgnored private var keepsAwake = false
    @ObservationIgnored private var appActive = true

    private enum Keys {
        static let run = "muscu.run"
        static let catalog = "muscu.catalog"
        static let loads = "muscu.loads"
        static let last = "muscu.lastSession"
        /// A finished session closed before the gateway took it: sent again at the next opening.
        static let pending = "muscu.pending"
        static let freeRest = "muscu.freeRest"
    }

    private static let restNotification = "muscu.rest"

    private init() {
        // The gym's network is flaky: the last list received is good enough to train.
        if let data = defaults.data(forKey: Keys.catalog), let cached = try? JSONDecoder().decode(MuscuCatalog.self, from: data) {
            catalog = cached
        }
        let local = defaults.data(forKey: Keys.loads).flatMap { try? JSONDecoder().decode(MuscuLoads.self, from: $0) }
        loads = MuscuLoads(gateway: catalog?.loads ?? [:], local: local)
        freeRest = defaults.data(forKey: Keys.freeRest).flatMap { try? JSONDecoder().decode(MuscuFreeRest.self, from: $0) }
            .flatMap { $0.isOver(at: .now) ? nil : $0 }
        restoreRun()
    }

    /// The run under way with sets left, and its session.
    var running: (run: MuscuRun, session: MuscuSession)? {
        guard let run, !run.isFinished, let session = sessions.first(where: { $0.id == run.sessionId }) else { return nil }
        return (run, session)
    }

    /// The rest counting down, the session's or one started from the chat.
    var rest: MuscuRestLink.Rest? {
        if let (run, session) = running {
            return run.rest.map {
                MuscuRestLink.Rest(until: $0.until, total: $0.total, title: $0.kind == .block ? String(localized: "Block change") : String(localized: "Rest"),
                                   next: run.stepLabel(in: session))
            }
        }
        return freeRest.map {
            MuscuRestLink.Rest(until: $0.until, total: $0.total, title: String(localized: "Rest"), next: String(localized: "Next set"))
        }
    }

    var sessions: [MuscuSession] { catalog?.sessions ?? [] }

    var session: MuscuSession? {
        let id = run?.sessionId ?? selectedId
        return sessions.first { $0.id == id } ?? MuscuPlan.pick(sessions, date: .now, lastId: defaults.object(forKey: Keys.last) as? Int)
    }

    func photo(for name: String) -> String? { catalog?.photos[name] ?? run?.photos?[name] }

    func model3D(for name: String) -> MuscuExercise3D? { MuscuExercise3D(name: name, equipment: catalog?.equipment?[name]) }

    func has(_ feature: MuscuCatalog.Feature) -> Bool { catalog?.has(feature) ?? false }

    func attach(_ api: any NuoAPI) {
        self.api = api as? any NuoMuscuAPI
    }

    func load() async {
        guard let api else {
            loadError = String(localized: "This gateway doesn't have the Gym screen.")
            return
        }
        loading = true
        defer { loading = false }
        do {
            let fresh = try await api.muscu()
            catalog = fresh
            loadError = nil
            if let data = try? JSONEncoder().encode(fresh) { defaults.set(data, forKey: Keys.catalog) }
            let local = defaults.data(forKey: Keys.loads).flatMap { try? JSONDecoder().decode(MuscuLoads.self, from: $0) }
            loads = MuscuLoads(gateway: fresh.loads, local: local)
            if run == nil { restoreRun() }
            MuscuWodStore.shared.catalogChanged()
            await sendPending()
        } catch {
            loadError = catalog == nil ? error.localizedDescription : nil
        }
    }

    func select(_ id: Int) {
        guard run == nil else { return }
        Haptics.selection()
        selectedId = id
    }

    /// `nuo://muscu/session/<id>` from the Coach: that session on the start screen, unless one is under way.
    func show(sessionId: Int) {
        guard run == nil else { return }
        selectedId = sessionId
    }

    // MARK: - Run

    func start() {
        guard let session, run == nil else { return }
        Haptics.send()
        begin(session, at: .now)
        changed()
    }

    private func begin(_ session: MuscuSession, at start: Date) {
        defaults.set(session.id, forKey: Keys.last)
        var run = MuscuRun(session: session, loads: loads, now: start)
        // A rest started from the chat goes on in the session.
        if let freeRest, !freeRest.isOver(at: .now) {
            run.rest = MuscuRun.Rest(until: freeRest.until, total: freeRest.total, kind: .set)
        }
        self.run = run
        upload = .idle
        freeRest = nil
        // Off by default: Apple's Workout app may be recording, and the watch keeps one workout at a time.
        if defaults.bool(forKey: AppIdentity.local(.muscuWatchWorkout)) { WatchSync.shared.startWatchWorkout() }
    }

    func completeSet() {
        mutate { run, session in run.completeSet(in: session, loads: &loads, now: .now) }
        setLogged()
    }

    /// After a set: its loads kept for next time, and the haptic of the set or of the session done.
    private func setLogged() {
        saveLoads()
        if let run, let session, run.allDone(in: session) { Haptics.success() } else { Haptics.send() }
    }

    private func saveLoads() {
        if let data = try? JSONEncoder().encode(loads) { defaults.set(data, forKey: Keys.loads) }
    }

    func skipSet() { mutate { run, session in run.skipSet(in: session, now: .now) } }
    func switchBlock(to block: Int) { mutate { run, _ in run.switchBlock(to: block) } }
    func addRest(_ seconds: Int) {
        if running?.run.rest != nil {
            mutate { run, _ in run.addRest(seconds: seconds) }
        } else if freeRest != nil {
            Haptics.tap()
            freeRest?.extend(by: seconds)
            changed()
        }
    }

    func endRest() {
        if running?.run.rest != nil {
            mutate { run, _ in run.endRest() }
        } else if freeRest != nil {
            Haptics.tap()
            freeRest = nil
            changed()
        }
    }

    /// The timer of the chat's bar during a session, for a set told to the Coach rather than ticked.
    func startRest() { mutate { run, session in run.startRest(in: session, now: .now) } }

    /// « Rest » in the Coach's chat with no session under way.
    func startFreeRest(_ seconds: Int) {
        guard running == nil else { return }
        Haptics.send()
        freeRest = MuscuFreeRest(seconds: seconds, now: .now)
        changed()
    }

    /// A tap on the watch, done as if on this screen.
    func perform(_ action: MuscuRestLink.Action, done: [MuscuRestLink.Done] = []) {
        switch action {
        case .setDone where !done.isEmpty:
            guard running != nil else { return }
            mutate { run, session in run.completeSet(in: session, done: done, loads: &loads, now: .now) }
            setLogged()
        case .setDone: if running != nil { completeSet() }
        case .moreRest: addRest(MuscuRestLink.moreRestSeconds)
        case .skipRest: endRest()
        }
    }
    func setReps(_ reps: Int, key: String) { mutate(haptic: false) { run, _ in run.setReps(reps, key: key) } }
    func setKg(_ kg: Double?, key: String) { mutate(haptic: false) { run, _ in run.setKg(kg, key: key) } }

    func replace(block: Int, exercise: Int, with name: String, photo: String? = nil) {
        let loads = self.loads
        mutate { run, session in run.replaceExercise(block: block, exercise: exercise, with: name, in: session, loads: loads, photo: photo) }
    }

    func addExercise(_ name: String, photo: String? = nil) {
        let loads = self.loads
        mutate { run, session in run.addExercise(name, in: session, loads: loads, photo: photo) }
    }

    func target(block: Int, exercise: Int) { replaceTarget = (block, exercise) }

    /// `nuo://muscu/use/<name>`: the Coach's replacement for the exercise it was asked about.
    func useFromCoach(_ name: String) {
        guard let run, !run.isFinished, let session else { return }
        let target = replaceTarget ?? (run.current, 0)
        replaceTarget = nil
        replace(block: target.block, exercise: target.exercise, with: name)
        if !run.isFinished(block: target.block, in: session) { switchBlock(to: target.block) }
    }

    /// `nuo://muscu/add/<name>`: an exercise the Coach adds to the session under way.
    func addFromCoach(_ name: String) {
        guard let run, !run.isFinished, has(.extras) else { return }
        addExercise(name)
    }

    func fillMissingKg(_ kg: Double, for name: String) {
        guard var run, run.isFinished else { return }
        run.fillMissingKg(kg, for: name)
        self.run = run
        upload = .idle
        changed()
    }

    func search(_ query: String) async -> [MuscuSearchResult.Exercise] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let api, has(.search), !q.isEmpty else { return [] }
        return (try? await api.searchMuscu(String(q.prefix(60))).exercises) ?? []
    }

    /// The workouts the Coach already logged on the session's day, which it can complete instead of adding one.
    func dayWorkouts() async -> [MuscuDayWorkouts.Workout] {
        guard let api, has(.merge), let run else { return [] }
        return (try? await api.muscuWorkouts(day: run.finishedBody().day).workouts) ?? []
    }

    /// "Finish" before the last set: what was done is logged.
    func finishNow() {
        mutate { run, _ in run.finish(now: .now) }
        Haptics.success()
    }

    /// Leaves the session without logging it.
    func abandon() {
        run = nil
        upload = .idle
        replaceTarget = nil
        changed()
    }

    /// Closes the recap of a finished session; one the gateway has not taken yet is kept to be sent later.
    func close() {
        guard let run, run.isFinished else { return }
        if !run.uploaded, !run.log.isEmpty, let data = try? JSONEncoder().encode(run.finishedBody()) {
            defaults.set(data, forKey: Keys.pending)
        }
        abandon()
    }

    private func sendPending() async {
        guard let api, let data = defaults.data(forKey: Keys.pending),
              let body = try? JSONDecoder().decode(MuscuFinishedBody.self, from: data) else { return }
        // The run id makes a second send of the same session harmless.
        if (try? await api.finishMuscu(body)) != nil { defaults.removeObject(forKey: Keys.pending) }
    }

    /// « Save » on the recap: the session goes to the Coach's log, into a workout of that day when one is picked.
    func send(into workout: Int? = nil) async {
        guard let api, var run, run.isFinished, !run.uploaded, upload != .sending else { return }
        guard !run.log.isEmpty else {
            run.uploaded = true
            self.run = run
            changed()
            return
        }
        upload = .sending
        do {
            _ = try await api.finishMuscu(run.finishedBody(into: workout))
            run.uploaded = true
            // The user may have closed the recap meanwhile.
            if self.run?.id == run.id { self.run = run }
            upload = .sent
            changed()
        } catch {
            upload = .failed(error.localizedDescription)
        }
    }

    // MARK: - From the Coach's chat

    /// `muscu_session` and `muscu_log`, run for the Coach by `DeviceToolsCenter`, maybe with the app in the background.
    func perform(_ tool: String, _ args: DeviceToolArgs) async throws -> JSONValue {
        if api == nil, let restored = ReminderNotifications.api() { attach(restored) }
        switch tool {
        case "muscu_session":
            // The Coach may have just saved a session.
            if running == nil { await load() }
            return describeForCoach()
        case "muscu_log":
            return try await fillIn(MuscuChat.parse(args, now: .now))
        default:
            throw DeviceToolError("Outil inconnu \(tool).")
        }
    }

    /// A saved run stays until its recap is closed: only its own save is answered with it, a later question with what comes next.
    private func describeForCoach(justSaved: Bool = false) -> JSONValue {
        if let run, let session = sessions.first(where: { $0.id == run.sessionId }), !run.uploaded || justSaved {
            return MuscuChat.describe(run, in: session, now: .now)
        }
        let next = MuscuPlan.pick(sessions, date: .now, lastId: defaults.object(forKey: Keys.last) as? Int)
        return MuscuChat.describe(next: next, all: sessions, loads: loads, saved: run)
    }

    private func fillIn(_ log: MuscuChat.Log) async throws -> JSONValue {
        if catalog == nil || log.sessionId.map({ id in !sessions.contains { $0.id == id } }) ?? false { await load() }
        if let run, run.isFinished {
            if run.uploaded {
                // Finishing again a session already saved is no mistake.
                if log.finish, log.told.isEmpty { return describeForCoach(justSaved: true) }
                close()
            } else if !log.finish || !log.told.isEmpty {
                throw DeviceToolError("La séance précédente est terminée mais pas encore enregistrée : l'utilisateur la vérifie et l'enregistre sur l'écran Muscu, ou tu l'enregistres avec finish seul s'il te le demande.")
            }
        }
        if run == nil {
            guard !log.finish || !log.told.isEmpty else { throw DeviceToolError("Aucune séance n'est en cours sur l'écran Muscu.") }
            let picked = log.sessionId.map { id in sessions.first { $0.id == id } } ?? session
            guard let started = picked else {
                throw DeviceToolError(log.sessionId == nil
                    ? "Aucune séance enregistrée : crée-la d'abord avec save_wod."
                    : "Aucune séance avec cet id : voir muscu_session.")
            }
            begin(started, at: log.startedAt ?? .now)
            changed()
        }
        guard var run, let session = sessions.first(where: { $0.id == run.sessionId }) else {
            throw DeviceToolError("La séance en cours n'existe plus parmi les séances enregistrées.")
        }
        if let id = log.sessionId, id != run.sessionId {
            throw DeviceToolError("Une autre séance est en cours : « \(session.name) » (id \(session.id)). L'utilisateur doit d'abord la terminer ou l'abandonner sur l'écran Muscu.")
        }
        if !run.isFinished {
            for told in log.told { run.tell(told, in: session, loads: &loads, now: .now) }
            guard run.log.count <= MuscuChat.maxSets else { throw DeviceToolError("Trop de séries dans cette séance (\(MuscuChat.maxSets) au plus).") }
            if log.rest, run.rest == nil, !run.allDone(in: session) { run.startRest(in: session, now: .now) }
            if log.finish {
                guard !run.log.isEmpty else { throw DeviceToolError("Aucune série n'est notée : rien à enregistrer.") }
                run.finish(now: .now)
            }
            self.run = run
            saveLoads()
            changed()
        }
        if log.finish { await send(into: MuscuChat.likely(await dayWorkouts())?.id) }
        return describeForCoach(justSaved: true)
    }

    // MARK: - App lifecycle

    /// The rest's notification only matters while the app is not on screen; in front, the in-app haptic says it.
    func scenePhaseChanged(active: Bool) {
        appActive = active
        // iOS starts no lock screen activity from the background, where the Coach may have started the session.
        if active { showActivity() }
        scheduleRestNotification()
        // The watch rings the rest's end itself only while this one does not: no double buzz.
        sendRestToWatch()
    }

    /// Also run on every change: a rest started from the watch while the app is in the background is announced too.
    private func scheduleRestNotification() {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [Self.restNotification])
        // A launch in the background by the watch's « Set done » never gets a scene phase change.
        guard !(appActive && UIApplication.shared.applicationState == .active) else { return }
        let content = UNMutableNotificationContent()
        let until: Date
        if let current = running, let rest = current.run.rest {
            until = rest.until
            content.body = "\(current.session.name) · \(current.run.stepLabel(in: current.session))"
        } else if let freeRest {
            until = freeRest.until
            content.body = String(localized: "Next set")
        } else {
            return
        }
        let left = until.timeIntervalSinceNow
        guard left > 1 else { return }
        content.title = String(localized: "Rest over")
        content.sound = .default
        content.userInfo = ["url": MuscuActivityAttributes.link.absoluteString]
        center.add(UNNotificationRequest(identifier: Self.restNotification, content: content,
                                         trigger: UNTimeIntervalNotificationTrigger(timeInterval: left, repeats: false)))
    }

    // MARK: - Internals

    private func mutate(haptic: Bool = true, _ change: (inout MuscuRun, MuscuSession) -> Void) {
        guard var run, let session = sessions.first(where: { $0.id == run.sessionId }) else { return }
        change(&run, session)
        self.run = run
        if haptic && !run.isFinished { Haptics.tap() }
        changed()
    }

    private func restoreRun() {
        run = MuscuRun.restore(defaults.data(forKey: Keys.run), sessions: sessions, now: .now)
        // Without the sessions yet (first launch, offline), the saved run waits for them.
        if run == nil, !sessions.isEmpty { defaults.removeObject(forKey: Keys.run) }
        changed(save: false)
    }

    /// Saves the run, then puts the rest everywhere it shows: alarm in the app, lock screen, watch, screen kept on.
    private func changed(save: Bool = true) {
        if save {
            if let run, let data = try? JSONEncoder().encode(run) { defaults.set(data, forKey: Keys.run) } else { defaults.removeObject(forKey: Keys.run) }
        }
        let running = run.map { !$0.isFinished } ?? false
        // Once every set is done the screen may sleep: only « Finish » is left. A rest started from the chat keeps it on
        // too, to be read from the bench. Only on a change: voice mode keeps the screen on too.
        let awake = freeRest != nil || running && !(run.flatMap { run in session.map { run.allDone(in: $0) } } ?? false)
        if awake != keepsAwake {
            keepsAwake = awake
            UIApplication.shared.isIdleTimerDisabled = awake
        }
        if let freeRest, let data = try? JSONEncoder().encode(freeRest) {
            defaults.set(data, forKey: Keys.freeRest)
        } else {
            defaults.removeObject(forKey: Keys.freeRest)
        }
        armRestAlarm()
        scheduleRestNotification()
        sendRestToWatch()
        showActivity()
    }

    private func showActivity() {
        guard let (run, session) = running else {
            if let freeRest { activity.update(freeRest: freeRest) } else { activity.end() }
            return
        }
        activity.update(session: session, run: run)
    }

    /// The rest and the set under way, for the watch. `phoneRings`: this iPhone's notification ends the rest (app not
    /// in front, so the iPhone is likely locked and the system hands it to the wrist).
    private func sendRestToWatch() {
        let rings = !(appActive && UIApplication.shared.applicationState == .active)
        var rest = self.rest
        rest?.phoneRings = rings
        let current = running
        WatchSync.shared.sendMuscuRest(rest, run: current.flatMap { $0.run.watchRun(in: $0.session, equipment: catalog?.equipment ?? [:]) })
    }

    private func armRestAlarm() {
        restAlarm?.cancel()
        if let until = run?.rest?.until {
            restAlarm = Task { [weak self] in
                let left = until.timeIntervalSinceNow
                if left > 0 { try? await Task.sleep(for: .seconds(left)) }
                guard !Task.isCancelled, let self, self.run?.rest?.until == until else { return }
                Haptics.success()
                self.mutate(haptic: false) { run, _ in run.endRest() }
            }
        } else if let until = freeRest?.until {
            restAlarm = Task { [weak self] in
                let left = until.timeIntervalSinceNow
                if left > 0 { try? await Task.sleep(for: .seconds(left)) }
                guard !Task.isCancelled, let self, self.freeRest?.until == until else { return }
                Haptics.success()
                self.freeRest = nil
                self.changed(save: false)
            }
        }
    }
}

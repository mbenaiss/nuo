#if os(iOS) && (DEBUG || NUO_BENCH)
import QuartzCore
import SwiftUI
import UIKit
import WebKit

/// `-demo -demoLongChat -demoScreen bench -frameBench all` opens every main screen in turn, leaves it alone, then scrolls it down and up
/// at a constant speed, and writes for each: how long the main thread worked to show it, what it costs at rest, every
/// frame that came late. `-frameBench chat,threads` keeps the screens whose name starts so, `-frameBenchRounds 3`
/// repeats them. One JSON line per phase goes to stdout and to Documents/frame-bench.jsonl. See docs/performance.md.
/// `-demoScreen bench` opens nothing: it keeps the notification prompt from covering the screens.
///
/// To measure what users get, build Release with `SWIFT_ACTIVE_COMPILATION_CONDITIONS='$(inherited) NUO_BENCH'`.
@MainActor
enum FrameBench {
    private static var started = false
    private static let scrollSpeed = 2_400.0
    private static var file: FileHandle?

    static func runIfRequested() {
        guard !started, DemoMode.isOn, let wanted = argument("-frameBench") else { return }
        started = true
        Task { await run(wanted == "all" ? nil : wanted.split(separator: ",").map(String.init), rounds: Int(argument("-frameBenchRounds") ?? "") ?? 1) }
    }

    private struct Screen {
        let name: String
        /// Time left to it before it counts as open.
        var settle = 1.2
        var scrolls = true
        let show: @MainActor () -> Void
        var close: @MainActor () -> Void = {}
    }

    private static func screens() -> [Screen] {
        let router = AppRouter.shared
        let workspace = WorkspaceRouter.shared
        func push(_ name: String, _ route: Route, scrolls: Bool = true) -> Screen {
            Screen(name: name, scrolls: scrolls, show: { router.path = [route] }, close: { router.path = [] })
        }
        func chat(_ name: String, _ bot: String, _ conversation: String) -> Screen {
            push(name, .chat(ChatTarget(botId: bot, conversationId: conversation)))
        }
        func tab(_ name: String, _ tab: AppTab) -> Screen {
            Screen(name: name, show: { workspace.tab = tab }, close: { workspace.tab = .bots })
        }
        return [
            Screen(name: "home", show: { workspace.tab = .bots; router.path = [] }),
            push("threads", .threads),
            chat("chat", "voyages", "c-voyages-1"),
            chat("chat-long", DemoLongChat.botId, DemoLongChat.conversationId),
            chat("chat-cards", "coach", "c-coach-1"),
            chat("chat-products", "coach", "c-coach-2"),
            chat("chat-code", "cobot", "c-cobot-1"),
            Screen(name: "chat-stream", settle: 0.6, scrolls: false, show: {
                router.path = [.chat(ChatTarget(botId: "voyages", conversationId: DemoLongChat.conversationId, initialPrompt: longPrompt))]
            }, close: { router.path = [] }),
            push("projects", .projects),
            push("ideas", .ideas),
            push("favorites", .favorites),
            push("settings", .settings),
            tab("calendar", .calendar),
            tab("reminders", .reminders),
            tab("files", .files),
            Screen(name: "collection", show: { workspace.showFiles([.collection("factures")]) }, close: { workspace.filesPath = []; workspace.tab = .bots }),
            Screen(name: "muscu", show: { workspace.showsMuscu = true }, close: { workspace.showsMuscu = false }),
            Screen(name: "exercise-3d", settle: 6, scrolls: false, show: { present3D() }, close: { topController()?.dismiss(animated: false) }),
        ]
    }

    /// Long enough for the demo bot to stream it back for about four seconds.
    private static var longPrompt: String {
        (0..<260).map { "Étape \($0) : le train AF1234 part à 9 h 42, l'hôtel garde les valises jusqu'à 18 h, 164 € la nuit." }.joined(separator: "\n")
    }

    private static func run(_ wanted: [String]?, rounds: Int) async {
        openFile()
        UIApplication.shared.isIdleTimerDisabled = true
        try? await Task.sleep(for: .seconds(4))
        let monitor = FrameMonitor()
        monitor.start()
        try? await Task.sleep(for: .milliseconds(500))
        write(["event": "start", "device": machine, "os": UIDevice.current.systemVersion, "maxFps": UIScreen.main.maximumFramesPerSecond,
               "displayLinkMs": rounded(monitor.period * 1_000), "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled, "thermal": ProcessInfo.processInfo.thermalState.rawValue])
        for round in 1...max(1, rounds) {
            for screen in screens() where wanted?.contains(where: { screen.name.hasPrefix($0) }) ?? true {
                await measure(screen, round: round, monitor)
            }
        }
        monitor.stop()
        write(["event": "done", "footprintMB": footprint])
        try? file?.close()
    }

    private static func measure(_ screen: Screen, round: Int, _ monitor: FrameMonitor) async {
        func phase(_ name: String, _ extra: [String: Any] = [:]) {
            write(["screen": screen.name, "round": round, "phase": name].merging(monitor.report()) { $1 }.merging(extra) { $1 })
        }
        monitor.reset()
        screen.show()
        try? await Task.sleep(for: .seconds(screen.settle))
        phase("open", ["footprintMB": footprint])

        // The first line of a streamed answer comes after the pause of the demo bot.
        monitor.reset()
        try? await Task.sleep(for: .seconds(screen.name == "chat-stream" ? 8 : 3))
        var extra: [String: Any] = [:]
        if screen.name == "exercise-3d" { extra = await pageFrames() }
        phase(screen.name == "chat-stream" ? "stream" : "rest", extra)

        if screen.scrolls, let scrollView = mainScrollView() {
            let start = scrollView.contentOffset.y
            // A chat opens on its end.
            let first: Double = start > scrollView.bounds.height ? -1 : 1
            for (name, direction) in [("scroll", first), ("scroll-back", -first)] {
                monitor.reset()
                await monitor.scroll(scrollView, speed: scrollSpeed * direction, seconds: 4)
                phase(name, ["contentHeight": Int(scrollView.contentSize.height)])
                try? await Task.sleep(for: .milliseconds(300))
            }
        }
        screen.close()
        try? await Task.sleep(for: .milliseconds(900))
    }

    // MARK: - What is on screen

    private static func topController() -> UIViewController? {
        let window = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows).first(where: \.isKeyWindow)
        var top = window?.rootViewController
        while let next = top?.presentedViewController, !next.isBeingDismissed { top = next }
        return top
    }

    /// The largest view on screen that has something to scroll up or down.
    private static func mainScrollView() -> UIScrollView? {
        guard let root = topController()?.view, let window = root.window else { return nil }
        var best: (UIScrollView, CGFloat)?
        var stack: [UIView] = [root]
        while let view = stack.popLast() {
            if view.isHidden || view.alpha < 0.01 { continue }
            stack.append(contentsOf: view.subviews)
            guard let scrollView = view as? UIScrollView, !(scrollView is UITextView), scrollView.isScrollEnabled,
                  scrollView.contentSize.height + scrollView.adjustedContentInset.top + scrollView.adjustedContentInset.bottom > scrollView.bounds.height + 20 else { continue }
            let visible = scrollView.convert(scrollView.bounds, to: window).intersection(window.bounds)
            let area = visible.isNull ? 0 : visible.width * visible.height
            if area > (best?.1 ?? 0) { best = (scrollView, area) }
        }
        return best?.0
    }

    private static func present3D() {
        let target = MuscuExercise3DTarget(model: MuscuExercise3D.allCases[0], name: "Leg Press", detail: "3 × 10 · 73 kg")
        let controller = UIHostingController(rootView: MuscuExercise3DView(target: target))
        controller.modalPresentationStyle = .fullScreen
        topController()?.present(controller, animated: false)
    }

    /// The 3D draws in the page's own process: only the page can count its frames.
    private static func pageFrames() async -> [String: Any] {
        guard let root = topController()?.view else { return [:] }
        var stack = [root]
        while let view = stack.popLast() {
            if let page = view as? WKWebView {
                let script = """
                return await new Promise((done) => {
                  const times = [];
                  const tick = (at) => { times.push(at); if (at - times[0] < 4000) requestAnimationFrame(tick); else {
                    const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
                    done({ pageFps: Math.round(10000 * gaps.length / (times[times.length - 1] - times[0])) / 10, pageP95Ms: Math.round(gaps[Math.floor(gaps.length * 0.95)] * 10) / 10, pageMaxMs: Math.round(gaps[gaps.length - 1]) });
                  } };
                  requestAnimationFrame(tick);
                });
                """
                return (try? await page.callAsyncJavaScript(script, contentWorld: .page) as? [String: Any]) ?? ["pageFps": "?"]
            }
            stack.append(contentsOf: view.subviews)
        }
        return ["pageFps": "no page"]
    }

    // MARK: - Report

    private static func argument(_ name: String) -> String? {
        let arguments = ProcessInfo.processInfo.arguments
        guard let index = arguments.firstIndex(of: name), index + 1 < arguments.count else { return nil }
        return arguments[index + 1]
    }

    private static func openFile() {
        let url = URL.documentsDirectory.appending(path: "frame-bench.jsonl")
        FileManager.default.createFile(atPath: url.path, contents: nil)
        file = try? FileHandle(forWritingTo: url)
    }

    private static func write(_ line: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: line, options: [.sortedKeys]) else { return }
        print("frame-bench " + (String(data: data, encoding: .utf8) ?? ""))
        fflush(stdout)
        try? file?.write(contentsOf: data + Data("\n".utf8))
    }

    private static var machine: String {
        var info = utsname()
        uname(&info)
        return withUnsafeBytes(of: &info.machine) { String(decoding: $0.prefix { $0 != 0 }, as: UTF8.self) }
    }

    private static var footprint: Int {
        var info = task_vm_info_data_t()
        var count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size)
        let result = withUnsafeMutablePointer(to: &info) {
            $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count) }
        }
        return result == KERN_SUCCESS ? Int(info.phys_footprint / 1_048_576) : 0
    }

    fileprivate static func rounded(_ value: Double) -> Double { (value * 10).rounded() / 10 }
}

/// Two clocks at once: the display link says when a frame came late, the run loop how long the main thread worked for it.
@MainActor
private final class FrameMonitor: NSObject {
    private var link: CADisplayLink?
    private var observers: [CFRunLoopObserver] = []
    private(set) var period = 1.0 / 60

    private var last: CFTimeInterval?
    private var awakeSince: CFTimeInterval?
    /// Main-thread work since the last frame.
    private var working = 0.0
    private var frames: [(at: Double, gap: Double, work: Double)] = []
    /// The longest time the main thread went without going back to its run loop: a tap would have waited that long.
    private var longestBlock = 0.0
    private var totalWork = 0.0
    private var wakeUps = 0
    private var began = CACurrentMediaTime()
    private var cpuAtStart = 0.0

    private weak var scrollView: UIScrollView?
    private var speed = 0.0

    func start() {
        let link = CADisplayLink(target: self, selector: #selector(tick(_:)))
        let most = Float(UIScreen.main.maximumFramesPerSecond)
        link.preferredFrameRateRange = CAFrameRateRange(minimum: min(80, most), maximum: most, preferred: most)
        link.add(to: .main, forMode: .common)
        self.link = link
        // First and last to run, so everything else (layout, Core Animation's commit) falls between the two.
        observe(.afterWaiting, order: .min) { $0.awakeSince = CACurrentMediaTime() }
        observe(.beforeWaiting, order: .max) { $0.slept() }
        reset()
    }

    func stop() {
        link?.invalidate()
        observers.forEach { CFRunLoopRemoveObserver(CFRunLoopGetMain(), $0, .commonModes) }
    }

    private func observe(_ activity: CFRunLoopActivity, order: CFIndex, _ action: @escaping @MainActor (FrameMonitor) -> Void) {
        let observer = CFRunLoopObserverCreateWithHandler(nil, activity.rawValue, true, order) { [weak self] _, _ in
            MainActor.assumeIsolated { if let self { action(self) } }
        }
        guard let observer else { return }
        CFRunLoopAddObserver(CFRunLoopGetMain(), observer, .commonModes)
        observers.append(observer)
    }

    private func slept() {
        guard let awakeSince else { return }
        let block = CACurrentMediaTime() - awakeSince
        self.awakeSince = nil
        working += block
        totalWork += block
        wakeUps += 1
        longestBlock = max(longestBlock, block)
    }

    func reset() {
        frames = []
        working = 0
        totalWork = 0
        wakeUps = 0
        longestBlock = 0
        last = nil
        // What runs now is the benchmark itself.
        awakeSince = CACurrentMediaTime()
        began = CACurrentMediaTime()
        cpuAtStart = Self.cpu()
    }

    func scroll(_ view: UIScrollView, speed: Double, seconds: Double) async {
        scrollView = view
        self.speed = speed
        try? await Task.sleep(for: .seconds(seconds))
        self.speed = 0
        scrollView = nil
    }

    @objc private func tick(_ link: CADisplayLink) {
        period = link.duration > 0 ? link.duration : period
        defer { last = link.timestamp }
        guard let last else { return working = 0 }
        let gap = link.timestamp - last
        frames.append((link.timestamp - began, gap, working))
        working = 0
        guard speed != 0, let scrollView else { return }
        let inset = scrollView.adjustedContentInset
        let top = -inset.top
        let bottom = max(top, scrollView.contentSize.height + inset.bottom - scrollView.bounds.height)
        let next = scrollView.contentOffset.y + speed * min(gap, 0.05)
        // At an end it turns back: a short screen is scrolled as long as a tall one.
        if next > bottom || next < top { speed = -speed }
        scrollView.contentOffset.y = min(bottom, max(top, next))
    }

    func report() -> [String: Any] {
        let elapsed = CACurrentMediaTime() - began
        let work = frames.map(\.work).sorted()
        let late = frames.filter { $0.gap > period * 1.5 }
        func percentile(_ p: Double) -> Double { work.isEmpty ? 0 : work[min(work.count - 1, Int(Double(work.count) * p))] * 1_000 }
        return [
            "seconds": FrameBench.rounded(elapsed),
            "frames": frames.count,
            "fps": FrameBench.rounded(Double(frames.count) / max(elapsed, 0.001)),
            "late": late.count,
            // Apple's measure of a hitch: milliseconds late per second. Under 5 is good, over 10 is felt.
            "hitchMsPerS": FrameBench.rounded(late.reduce(0) { $0 + $1.gap - period } * 1_000 / max(elapsed, 0.001)),
            "workP50Ms": FrameBench.rounded(percentile(0.5)),
            "workP95Ms": FrameBench.rounded(percentile(0.95)),
            "workMaxMs": FrameBench.rounded((work.last ?? 0) * 1_000),
            "longestBlockMs": FrameBench.rounded(longestBlock * 1_000),
            "mainMs": FrameBench.rounded(totalWork * 1_000),
            "cpuPercent": FrameBench.rounded((Self.cpu() - cpuAtStart) / max(elapsed, 0.001) * 100),
            // When each came and how late: to find it again in a trace.
            "worst": late.sorted { $0.gap > $1.gap }.prefix(8).map { ["at": FrameBench.rounded($0.at * 1_000), "ms": FrameBench.rounded($0.gap * 1_000), "work": FrameBench.rounded($0.work * 1_000)] },
        ]
    }

    private static func cpu() -> Double {
        var usage = rusage()
        getrusage(RUSAGE_SELF, &usage)
        func seconds(_ t: timeval) -> Double { Double(t.tv_sec) + Double(t.tv_usec) / 1_000_000 }
        return seconds(usage.ru_utime) + seconds(usage.ru_stime)
    }
}
#endif

import Foundation

/// The Coach's WODs as the iPhone last sent them, kept so a workout can follow one with the iPhone out of reach.
enum WatchWods {
    private static let key = AppIdentity.local(.watchWods)
    private static let isDemo = ProcessInfo.processInfo.arguments.contains("-demo")

    static var plans: [IntervalPlan] {
        if isDemo { return WatchDemoSeed.wods }
        return UserDefaults.standard.data(forKey: key).flatMap(WatchWodsPayload.decode) ?? []
    }

    static func save(_ plans: [IntervalPlan]) {
        guard let data = WatchWodsPayload.encode(plans) else { return }
        UserDefaults.standard.set(data, forKey: key)
    }
}

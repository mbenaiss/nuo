import Foundation

/// The app talks to its built-in sample gateway: launched with `-demo` (screenshots, UI tests), or chosen on the
/// pairing screen, a choice kept across launches until the user leaves the demo from the settings.
struct DemoMode {
    let arguments: [String]
    let defaults: UserDefaults
    var key = AppIdentity.local(.demoChosen)

    static var current: DemoMode { DemoMode(arguments: ProcessInfo.processInfo.arguments, defaults: .standard) }
    static var isOn: Bool { current.isOn }

    var isOn: Bool { isLaunchArgument || isChosen }
    /// Screenshot and test launches stay in the demo whatever the user does in it.
    var isLaunchArgument: Bool { arguments.contains("-demo") }
    var isChosen: Bool { defaults.bool(forKey: key) }

    func choose(_ on: Bool) {
        if on { defaults.set(true, forKey: key) } else { defaults.removeObject(forKey: key) }
    }
}

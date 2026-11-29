import Foundation
import Testing

@Suite struct DemoModeTests {
    private func defaults() -> UserDefaults {
        let name = "DemoModeTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: name)!
        defaults.removePersistentDomain(forName: name)
        return defaults
    }

    @Test func aFreshInstallIsNotInTheDemo() {
        let mode = DemoMode(arguments: ["Nuo"], defaults: defaults())
        #expect(!mode.isOn)
    }

    @Test func tryingTheDemoLastsUntilTheUserLeavesIt() {
        let store = defaults()
        DemoMode(arguments: ["Nuo"], defaults: store).choose(true)
        let relaunched = DemoMode(arguments: ["Nuo"], defaults: store)
        #expect(relaunched.isOn && relaunched.isChosen && !relaunched.isLaunchArgument)
        relaunched.choose(false)
        #expect(!DemoMode(arguments: ["Nuo"], defaults: store).isOn)
        #expect(store.object(forKey: relaunched.key) == nil)
    }

    @Test func aScreenshotLaunchStaysInTheDemoWithoutAChoice() {
        let mode = DemoMode(arguments: ["Nuo", "-demo", "-demoScreen", "recipe"], defaults: defaults())
        #expect(mode.isOn && mode.isLaunchArgument && !mode.isChosen)
    }
}

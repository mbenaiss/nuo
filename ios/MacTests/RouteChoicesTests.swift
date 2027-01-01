import Foundation
import Testing

struct RouteChoicesTests {
    private let wifi = "wifi-en0|192.0.2.1"
    private let restart = Date(timeIntervalSince1970: 1_796_320_000)

    @Test func goesBackHomeAfterTheGatewayRestarted() {
        var choices = RouteChoices([wifi: false])
        choices.remember(internet: true, on: wifi, at: restart)
        let early = choices.takeHomeRetry(on: wifi, at: restart + RouteChoices.homeRetryInterval - 1)
        let due = choices.takeHomeRetry(on: wifi, at: restart + RouteChoices.homeRetryInterval)
        #expect(!early)
        #expect(due)

        choices.remember(internet: false, on: wifi, at: restart + 301)
        #expect(choices.usesInternet(on: wifi) == false)
    }

    @Test func triesHomeAtTheFirstRequestAfterALaunchThenOncePerInterval() {
        var choices = RouteChoices([wifi: true])
        let first = choices.takeHomeRetry(on: wifi, at: restart)
        let second = choices.takeHomeRetry(on: wifi, at: restart + 1)
        #expect(first)
        #expect(!second)
        #expect(choices.usesInternet(on: wifi) == true)
    }

    @Test func triesHomeAgainWhenAVPNComesUpOnTheSameNetwork() {
        let cellular = "cellular-pdp_ip0|"
        var choices = RouteChoices()
        choices.remember(internet: true, on: cellular, at: restart)
        let before = choices.takeHomeRetry(on: cellular, at: restart + 20)
        choices.networkChanged(to: cellular)
        let after = choices.takeHomeRetry(on: cellular, at: restart + 21)
        let again = choices.takeHomeRetry(on: cellular, at: restart + 22)
        #expect(!before)
        #expect(after)
        #expect(!again)
        #expect(choices.usesInternet(on: cellular) == true)
    }

    @Test func leavesHomeAndUnknownNetworksAlone() {
        var choices = RouteChoices([wifi: false])
        let home = choices.takeHomeRetry(on: wifi, at: restart)
        let unknown = choices.takeHomeRetry(on: "cellular-pdp_ip0|", at: restart)
        #expect(!home)
        #expect(!unknown)
        #expect(choices.usesInternet(on: "cellular-pdp_ip0|") == nil)
    }

    @Test func aDevicePairedWithTheInternetAddressAdoptsTheHomeOne() {
        let internet = URL(string: "https://nuo.example.com")!
        let home = URL(string: "https://nuo.home.example.com")!
        #expect(RouteChoices.homeToAdopt(advertised: home.absoluteString, current: internet, internet: internet) == home)
        #expect(RouteChoices.homeToAdopt(advertised: home.absoluteString, current: URL(string: "http://192.0.2.10:8790")!, internet: internet) == nil)
        #expect(RouteChoices.homeToAdopt(advertised: nil, current: internet, internet: internet) == nil)
        #expect(RouteChoices.homeToAdopt(advertised: "http://192.0.2.10:8790", current: internet, internet: internet) == nil)
        #expect(RouteChoices.homeToAdopt(advertised: internet.absoluteString, current: internet, internet: internet) == nil)
        #expect(RouteChoices.homeToAdopt(advertised: home.absoluteString, current: internet, internet: nil) == nil)
    }

    @Test func onlyTheGatewayCountsAsHome() {
        #expect(RouteChoices.isGateway(status: 200, body: Data(#"{"ok":true,"version":"1.1.0","agents":[]}"#.utf8)))
        #expect(!RouteChoices.isGateway(status: 200, body: Data("<!DOCTYPE html><title>Sign in</title>".utf8)))
        #expect(!RouteChoices.isGateway(status: 403, body: Data(#"{"ok":true}"#.utf8)))
        #expect(!RouteChoices.isGateway(status: nil, body: Data()))
    }
}

import Foundation

/// Which address reached the gateway on each network: home, or internet. Home is remembered until it fails. Internet
/// is only a fallback, so home is tried again: a restart of the gateway must not leave a device at home on the
/// internet address, where some requests are refused.
struct RouteChoices {
    static let homeRetryInterval: TimeInterval = 5 * 60

    private(set) var internetByNetwork: [String: Bool]
    private var homeTriedAt: [String: Date] = [:]

    init(_ internetByNetwork: [String: Bool] = [:]) {
        self.internetByNetwork = internetByNetwork
    }

    func usesInternet(on network: String) -> Bool? { internetByNetwork[network] }

    mutating func remember(internet: Bool, on network: String, at now: Date) {
        internetByNetwork[network] = internet
        homeTriedAt[network] = internet ? now : nil
    }

    /// A VPN can come up without changing what identifies the network: the next request tries home again.
    mutating func networkChanged(to network: String) {
        homeTriedAt[network] = nil
    }

    /// True at most once per interval and network, and at the first request after a launch or a change of network.
    mutating func takeHomeRetry(on network: String, at now: Date) -> Bool {
        guard internetByNetwork[network] == true else { return false }
        if let last = homeTriedAt[network], now.timeIntervalSince(last) < Self.homeRetryInterval { return false }
        homeTriedAt[network] = now
        return true
    }

    /// The home address to keep instead of `current`, for a device paired with the internet address. Only over HTTPS:
    /// the device moves there by itself, with its token.
    static func homeToAdopt(advertised: String?, current: URL, internet: URL?) -> URL? {
        guard let internet, current.host() == internet.host(),
              let home = advertised.flatMap(URL.init(string:)), home.scheme == "https",
              let host = home.host(), host != internet.host()
        else { return nil }
        return home
    }

    /// The gateway's own answer: a sign-in page in front of it also answers 200.
    static func isGateway(status: Int?, body: Data) -> Bool {
        guard status == 200, let reply = try? JSONSerialization.jsonObject(with: body) as? [String: Any] else { return false }
        return reply["ok"] as? Bool == true
    }
}

import Foundation
import Network

/// Picks how to reach the gateway: the home address (Caddy, LAN/VPN) when it answers quickly, else the internet
/// address (Cloudflare Tunnel + Access headers). The choice is remembered per network (RouteChoices), so at home it is instant.
actor GatewayRouter {
    private var lan: URL
    private var internet: URL?
    private var internetHeaders: [String: String]
    private var networkKey = "unknown"
    private var choices: RouteChoices
    private var probing: Task<Bool, Never>?
    private let monitor = NWPathMonitor()

    private static let choicesKey = AppIdentity.local(.routeChoices)
    private static let lanProbeTimeout: TimeInterval = 1.5
    /// Longer: someone waits for an answer only home gives, and a VPN that just came up is slow to its first reply.
    private static let returnHomeTimeout: TimeInterval = 4

    init(lan: URL, internet: URL?, internetHeaders: [String: String]) {
        self.lan = lan
        self.internet = internet
        self.internetHeaders = internetHeaders
        choices = RouteChoices((UserDefaults.standard.dictionary(forKey: Self.choicesKey) as? [String: Bool]) ?? [:])
        monitor.pathUpdateHandler = { [weak self] path in
            let key = Self.key(for: path)
            Task { await self?.setNetwork(key) }
        }
        monitor.start(queue: DispatchQueue(label: AppIdentity.scoped("path")))
    }

    deinit { monitor.cancel() }

    static func fromSharedCredentials(fallbackLAN: URL) -> GatewayRouter {
        GatewayRouter(lan: SharedCredentials.gatewayURL ?? fallbackLAN, internet: SharedCredentials.publicURL, internetHeaders: SharedCredentials.accessHeaders())
    }

    var lanRoute: GatewayRoute { GatewayRoute(baseURL: lan, headers: [:], isInternet: false) }
    var internetRoute: GatewayRoute? { internet.map { GatewayRoute(baseURL: $0, headers: internetHeaders, isInternet: true) } }

    func route() async -> GatewayRoute {
        guard let internetRoute else { return lanRoute }
        // Paired remotely, the "home" address is the public one: without the Access headers Cloudflare refuses it.
        if lan.host() == internetRoute.baseURL.host() { return internetRoute }
        if let useInternet = choices.usesInternet(on: networkKey) {
            retryHome()
            return useInternet ? internetRoute : lanRoute
        }
        let task = probing ?? Task { await Self.lanAnswers(lan) == false }
        probing = task
        let useInternet = await task.value
        probing = nil
        remember(useInternet)
        return useInternet ? internetRoute : lanRoute
    }

    /// The home address answered with something that is not the gateway (e.g. Cloudflare Access refusing a
    /// request without its headers): stop preferring it on this network.
    func homeRefused() {
        remember(true)
    }

    /// The gateway takes this request from home only, and it came through the internet: the home address if it answers
    /// now, as when a VPN came up after the internet address was chosen.
    func returnHome() async -> GatewayRoute? {
        guard let internet, lan.host() != internet.host() else { return nil }
        let network = networkKey
        guard await Self.lanAnswers(lan, within: Self.returnHomeTimeout) else { return nil }
        if networkKey == network { remember(false) }
        return lanRoute
    }

    /// A public address or Access token configured on the gateway after this device was paired.
    func updateInternet(_ url: URL?, headers: [String: String]) {
        internet = url
        internetHeaders = headers
    }

    func updateHome(_ url: URL) {
        lan = url
    }

    /// The other address, after `failed` could not reach the gateway at all.
    func alternative(to failed: GatewayRoute) -> GatewayRoute? {
        let other = failed.isInternet ? lanRoute : internetRoute
        if let other { remember(other.isInternet) }
        return other
    }

    /// In the background: the request that asked for a route does not wait for an address that may not answer.
    private func retryHome() {
        let network = networkKey
        guard choices.takeHomeRetry(on: network, at: .now) else { return }
        Task {
            guard await Self.lanAnswers(lan), networkKey == network else { return }
            remember(false)
        }
    }

    private func remember(_ useInternet: Bool) {
        choices.remember(internet: useInternet, on: networkKey, at: .now)
        UserDefaults.standard.set(choices.internetByNetwork, forKey: Self.choicesKey)
    }

    private func setNetwork(_ key: String) {
        networkKey = key
        choices.networkChanged(to: key)
    }

    private static func lanAnswers(_ lan: URL, within timeout: TimeInterval = lanProbeTimeout) async -> Bool {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = timeout
        configuration.timeoutIntervalForResource = timeout
        configuration.waitsForConnectivity = false
        let session = URLSession(configuration: configuration)
        defer { session.invalidateAndCancel() }
        guard let url = URL(string: "/api/health", relativeTo: lan) else { return false }
        guard let (body, response) = try? await session.data(from: url) else { return false }
        return RouteChoices.isGateway(status: (response as? HTTPURLResponse)?.statusCode, body: body)
    }

    /// Identifies "this network" without location data: interface kinds, names and the default gateways.
    private static func key(for path: NWPath) -> String {
        guard path.status == .satisfied else { return "offline" }
        let interfaces = path.availableInterfaces.map { "\($0.type)-\($0.name)" }.joined(separator: ",")
        let gateways = path.gateways.map { "\($0)" }.joined(separator: ",")
        return "\(interfaces)|\(gateways)"
    }
}

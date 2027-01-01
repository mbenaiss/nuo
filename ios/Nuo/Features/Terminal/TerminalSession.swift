import Foundation
import Observation

/// One live connection to a terminal; the stream ends when the socket closes.
@MainActor
protocol TerminalTransport: AnyObject {
    func connect() -> AsyncStream<TerminalEvent>
    func send(_ input: Data)
    func resize(cols: Int, rows: Int)
    func ping()
    func disconnect()
}

/// A terminal on screen: its emulator, and the socket that comes and goes under it (the token lasts 15 minutes, and a
/// phone puts its sockets to sleep) while the shell keeps running on the other side.
@MainActor
@Observable
final class TerminalSession: Identifiable {
    enum Phase: Equatable {
        case connecting, ready
        case offline, away
        /// Waiting for the user to ask again, with their face (away from home).
        case locked
        case ended(String)
    }

    let info: TerminalInfo
    private(set) var phase: Phase = .connecting
    private(set) var title: String
    @ObservationIgnored let emulator = TerminalEmulator()
    @ObservationIgnored private let transport: any TerminalTransport
    @ObservationIgnored private var loop: Task<Void, Never>?

    nonisolated var id: String { info.id }

    var hasEnded: Bool { if case .ended = phase { true } else { false } }

    init(info: TerminalInfo, transport: any TerminalTransport) {
        self.info = info
        self.transport = transport
        title = info.targetName
        emulator.onInput = { [weak self] in self?.transport.send($0) }
        emulator.onResize = { [weak self] in self?.transport.resize(cols: $0, rows: $1) }
        emulator.onTitle = { [weak self] title in
            guard let self else { return }
            self.title = title.isEmpty ? self.info.targetName : title
        }
    }

    func start() {
        guard loop == nil, !hasEnded else { return }
        if phase == .locked { phase = .connecting }
        loop = Task { [weak self] in await self?.run() }
    }

    func stop() {
        loop?.cancel()
        loop = nil
        transport.disconnect()
        if !hasEnded { phase = .connecting }
    }

    private func run() async {
        var attempt = 0
        let pinger = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(25))
                guard let self, !Task.isCancelled else { return }
                self.transport.ping()
            }
        }
        defer { pinger.cancel() }
        while !Task.isCancelled, !hasEnded {
            var opened = false
            var refused = false
            for await event in transport.connect() {
                if event == .away || event == .locked { refused = true } else { opened = true }
                apply(event)
            }
            guard !Task.isCancelled, !hasEnded else { return }
            // A face was asked for and not given: asking again is the user's move, not a retry's.
            if phase == .locked {
                loop = nil
                return
            }
            attempt = opened ? 0 : attempt + 1
            // An expired token closes the socket every quarter of an hour: that one comes back at once, unseen.
            if attempt > 0, !refused { phase = .offline }
            try? await Task.sleep(for: .milliseconds(attempt == 0 ? 200 : 1000 * min(15, 1 << min(attempt, 4))))
        }
    }

    private func apply(_ event: TerminalEvent) {
        switch event {
        case let .reset(replay):
            phase = .ready
            emulator.reset(replay: replay)
            transport.resize(cols: emulator.size.cols, rows: emulator.size.rows)
        case let .output(data):
            emulator.write(data)
        case let .exit(code, error):
            phase = .ended(Self.ending(code: code, error: error))
        case .away:
            phase = .away
        case .locked:
            phase = .locked
        }
    }

    static func ending(code: Int?, error: String?) -> String {
        if let error { return String(localized: "Terminal closed: \(error)") }
        if let code, code != 0 { return String(localized: "The shell ended with code \(code).") }
        return String(localized: "The shell ended.")
    }
}

/// `GET /api/terminals/:id/ws` with the device's access token, on the route the app uses. On the internet route the
/// gateway also takes a ticket, given for a Face ID and used once (`NuoClient.terminalTicket`).
@MainActor
final class LiveTerminalTransport: TerminalTransport {
    typealias Ticket = @Sendable (String) async throws -> String

    private let id: String
    private let auth: AuthSession
    private let ticket: Ticket?
    private let session = URLSession(configuration: .default)
    private var task: URLSessionWebSocketTask?
    /// The token the gateway last got for the open socket.
    private var sentToken: String?

    init(id: String, auth: AuthSession, ticket: Ticket? = nil) {
        self.id = id
        self.auth = auth
        self.ticket = ticket
    }

    func connect() -> AsyncStream<TerminalEvent> {
        let (stream, continuation) = AsyncStream<TerminalEvent>.makeStream(bufferingPolicy: .unbounded)
        let runner = Task { @MainActor [weak self] in
            await self?.receive(into: continuation)
            continuation.finish()
        }
        continuation.onTermination = { _ in runner.cancel() }
        return stream
    }

    func send(_ input: Data) { task?.send(.data(input)) { _ in } }
    func resize(cols: Int, rows: Int) { task?.send(.string(TerminalWire.resize(cols: cols, rows: rows))) { _ in } }
    func ping() {
        task?.send(.string(TerminalWire.ping)) { _ in }
        Task { await renewToken() }
    }

    /// Each new socket costs a Face ID away from home: the refreshed token goes on the one that is open instead.
    private func renewToken() async {
        guard let task, let token = try? await auth.token(), token != sentToken, self.task === task else { return }
        sentToken = token
        task.send(.string(TerminalWire.auth(token))) { _ in }
    }

    func disconnect() {
        task?.cancel(with: .goingAway, reason: nil)
        task = nil
    }

    private func receive(into continuation: AsyncStream<TerminalEvent>.Continuation) async {
        let route = await auth.router.route()
        guard let token = try? await auth.token(), var components = URLComponents(url: route.baseURL, resolvingAgainstBaseURL: false) else { return }
        components.scheme = components.scheme == "http" ? "ws" : "wss"
        components.path = "/api/terminals/\(id)/ws"
        guard let url = components.url, !Task.isCancelled else { return }
        var request = URLRequest(url: url)
        for (name, value) in route.headers { request.setValue(value, forHTTPHeaderField: name) }
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        var ticketed = false
        if route.isInternet, let ticket {
            do {
                request.setValue(try await ticket(id), forHTTPHeaderField: "X-Nuo-Terminal-Ticket")
                ticketed = true
            } catch NuoError.notFound {
                // The terminal is gone, which the socket will say; or a gateway that knows no tickets and takes none.
            } catch let NuoError.server(status, message) where status == 403 && message.contains("home or the VPN") {
                continuation.yield(.away)
                return
            } catch NuoError.offline {
                return
            } catch is CancellationError {
                return
            } catch {
                continuation.yield(.locked)
                return
            }
            guard !Task.isCancelled else { return }
            // Asking for the ticket found home again, which takes none: the socket follows.
            if await !auth.router.route().isInternet {
                await receive(into: continuation)
                return
            }
        }
        sentToken = token
        let task = session.webSocketTask(with: request)
        task.maximumMessageSize = 4 << 20
        self.task = task
        task.resume()
        defer {
            task.cancel(with: .goingAway, reason: nil)
            if self.task === task { self.task = nil }
        }
        if await Self.pump(task, into: continuation) { return }
        let status = (task.response as? HTTPURLResponse)?.statusCode
        // The gateway restarted, or the shell ended while nothing was connected: it will not come back.
        if status == 404 {
            continuation.yield(.exit(code: nil, error: nil))
            return
        }
        guard !Task.isCancelled else { return }
        if SocketRefusal.doubtsToken(status: status) { await auth.invalidate(token) }
        // The ticket is spent: another try would ask for the face again, so the user decides.
        if ticketed { continuation.yield(.locked) } else if status == 403 { continuation.yield(.away) }
        _ = await auth.router.alternative(to: route)
    }

    private nonisolated static func pump(_ task: URLSessionWebSocketTask, into continuation: AsyncStream<TerminalEvent>.Continuation) async -> Bool {
        var received = false
        while !Task.isCancelled {
            guard let message = try? await task.receive() else { break }
            received = true
            switch message {
            case let .data(data): continuation.yield(.output(data))
            case let .string(text): if let event = TerminalWire.decode(text) { continuation.yield(event) }
            @unknown default: continue
            }
        }
        return received
    }
}

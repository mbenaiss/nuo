import Foundation

/// Another computer of the owner, linked to the gateway by the Nuo companion (docs/companion.md).
struct Computer: Codable, Identifiable, Hashable, Sendable {
    struct Access: Codable, Hashable, Sendable {
        var browser = false
        var terminal = false
        var commands = false
    }

    var id: String
    var name: String
    var platform: String?
    var online: Bool
    var createdAt: Date
    var lastSeenAt: Date?
    var access: Access
    /// What the computer's own companion settings accept; known while it is online.
    var allows: [String]?

    /// Turned on here and refused there: nothing on the gateway can change it.
    func refuses(_ feature: String) -> Bool {
        allows.map { !$0.contains(feature) } ?? false
    }
}

struct ComputerCode: Codable, Hashable, Sendable {
    var code: String
    var expiresAt: Date
}

/// `PATCH /api/companions/:id`: only what changes is sent.
struct ComputerChange: Encodable, Sendable {
    var name: String?
    var browser: Bool?
    var terminal: Bool?
    var commands: Bool?
}

/// A shell the gateway keeps open for this device, on its own machine or on a computer.
struct TerminalInfo: Codable, Identifiable, Hashable, Sendable {
    static let gateway = "gateway"

    var id: String
    /// `gateway`, or the id of a computer.
    var target: String
    var targetName: String
    var cols: Int
    var rows: Int
    var createdAt: Date
}

/// The owner's computers and terminals; separate from `NuoAPI` so the demo backend opts in here.
protocol NuoComputersAPI: Sendable {
    func computers() async throws -> [Computer]
    /// The next three need a fresh Face ID, which the client asks for when the gateway answers 403 `stepUp`.
    func createComputerCode() async throws -> ComputerCode
    func updateComputer(id: String, _ change: ComputerChange) async throws -> Computer
    /// `run` is typed in the shell once it is open in `folder`.
    func openTerminal(target: String, folder: String?, run: String?) async throws -> TerminalInfo
    func removeComputer(id: String) async throws
    func terminals() async throws -> [TerminalInfo]
    func closeTerminal(id: String) async throws
}

extension NuoClient: NuoComputersAPI {
    func computers() async throws -> [Computer] { try await request("GET", "/api/companions") }
    func createComputerCode() async throws -> ComputerCode { try await request("POST", "/api/companions/codes") }
    func updateComputer(id: String, _ change: ComputerChange) async throws -> Computer {
        try await request("PATCH", "/api/companions/\(id)", body: change)
    }

    /// At home a Face ID step-up opens it. Away from home the gateway takes only a signature of this very call by the
    /// Face ID key, and says so: the passcode does not open a shell from outside.
    func openTerminal(target: String, folder: String?, run: String?) async throws -> TerminalInfo {
        struct Body: Encodable { let target: String, cwd: String?, run: String? }
        let body = Body(target: target, cwd: folder, run: run)
        do {
            let opened: TerminalInfo = try await request("POST", "/api/terminals", body: body)
            // Opened at home: the Face ID key that terminals take away from home can only be set up from here, so it is
            // now, once, rather than found missing outside.
            if ActionKey.isSupported, ActionKey.load() == nil { _ = try? await actionKey(fresh: true) }
            return opened
        } catch let NuoError.server(status, message) where status == 403 && message.contains("Face ID key") {
            return try await signed("POST", "/api/terminals", body: body, reason: String(localized: "Open a terminal away from home"))
        }
    }

    /// What lets one socket join a terminal from the internet, given for a Face ID. Asked without a signature first:
    /// the gateway then says whether a face is needed here at all, before any prompt shows. Once the prompt was shown,
    /// whatever fails but the network reads as a refusal (`stepUpCancelled`), so that nothing asks again by itself.
    func terminalTicket(id: String) async throws -> String {
        struct Reply: Decodable { let ticket: String }
        let path = "/api/terminals/\(id)/tickets"
        do {
            let reply: Reply = try await request("POST", path)
            return reply.ticket
        } catch let NuoError.server(status, message) where status == 403 && message.contains("takes a signature") {
            do {
                let reply: Reply = try await signed("POST", path, body: Optional<String>.none, reason: String(localized: "Reconnect to the terminal"))
                return reply.ticket
            } catch NuoError.offline {
                throw NuoError.offline
            } catch is CancellationError {
                throw CancellationError()
            } catch {
                throw NuoError.stepUpCancelled
            }
        }
    }

    func removeComputer(id: String) async throws { try await send("DELETE", "/api/companions/\(id)") }
    func terminals() async throws -> [TerminalInfo] { try await request("GET", "/api/terminals") }
    func closeTerminal(id: String) async throws { try await send("DELETE", "/api/terminals/\(id)") }
}

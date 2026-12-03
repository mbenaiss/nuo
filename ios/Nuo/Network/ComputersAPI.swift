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

    func openTerminal(target: String, folder: String?, run: String?) async throws -> TerminalInfo {
        struct Body: Encodable { let target: String, cwd: String?, run: String? }
        return try await request("POST", "/api/terminals", body: Body(target: target, cwd: folder, run: run))
    }

    func removeComputer(id: String) async throws { try await send("DELETE", "/api/companions/\(id)") }
    func terminals() async throws -> [TerminalInfo] { try await request("GET", "/api/terminals") }
    func closeTerminal(id: String) async throws { try await send("DELETE", "/api/terminals/\(id)") }
}

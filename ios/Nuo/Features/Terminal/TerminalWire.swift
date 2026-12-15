import Foundation

enum TerminalEvent: Equatable, Sendable {
    /// Clear the screen; the next `replay` bytes were already shown once.
    case reset(replay: Int)
    case output(Data)
    case exit(code: Int?, error: String?)
    /// The gateway does not serve terminals on this network; the shell keeps running.
    case away
    /// Away from home, joining takes a Face ID that was not given, or whose socket was refused: the shell keeps
    /// running, and nothing asks again until the user does.
    case locked
}

/// What a refused socket says: each needless refresh of the token is a line of the security activity.
enum SocketRefusal {
    /// Refused for the place, or because what it names is gone, off or asleep: the token was accepted.
    static func doubtsToken(status: Int?) -> Bool {
        guard let status else { return true }
        return ![403, 404, 409, 503].contains(status)
    }
}

/// Messages of `GET /api/terminals/:id/ws` (docs/protocol.md, "Terminals"): bytes both ways, control messages as text.
enum TerminalWire {
    private struct Message: Decodable {
        let type: String
        let replay: Int?
        let code: Int?
        let error: String?
    }

    static func decode(_ text: String) -> TerminalEvent? {
        guard let message = try? JSONDecoder().decode(Message.self, from: Data(text.utf8)) else { return nil }
        switch message.type {
        case "reset": return .reset(replay: max(0, message.replay ?? 0))
        case "exit": return .exit(code: message.code, error: message.error)
        default: return nil
        }
    }

    static func resize(cols: Int, rows: Int) -> String { #"{"type":"resize","cols":\#(cols),"rows":\#(rows)}"# }
    static let ping = #"{"type":"ping"}"#
    /// The refreshed access token, sent on the open socket so that the gateway does not hang up when the first one expires.
    static func auth(_ token: String) -> String {
        let quoted = (try? JSONEncoder().encode(token)).flatMap { String(data: $0, encoding: .utf8) } ?? "\"\""
        return #"{"type":"auth","accessToken":\#(quoted)}"#
    }
}

/// Counts down the bytes of a replay: while some are left, the emulator's own answers must not reach the shell, which
/// would read them as typed text.
struct TerminalReplay: Equatable {
    private(set) var remaining = 0

    mutating func begin(_ bytes: Int) { remaining = bytes }

    /// Splits what arrived into the part that is replay and the part that is live.
    mutating func take(_ data: Data) -> (replayed: Data, live: Data) {
        let count = min(remaining, data.count)
        remaining -= count
        return (Data(data.prefix(count)), Data(data.dropFirst(count)))
    }
}

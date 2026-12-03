import Foundation

/// Where a conversation is, as the lists show it. The gateway keeps how the last turn ended and whether it was read, so
/// every device says the same; what runs right now comes from the live turns.
enum ThreadStatus: Hashable, Sendable {
    /// Nothing goes on until the user allows or refuses.
    case permission
    /// The answer ends on a question to the user.
    case question
    case running(phase: TurnPhase, tool: String?, detail: String?)
    /// Its message is queued behind the turns of other conversations.
    case queued
    case failed(reason: String?)
    /// Cut by a restart of the gateway.
    case interrupted
    case unread
    case idle

    /// What lists sort, group and filter by.
    enum Kind: String, CaseIterable, Identifiable, Sendable {
        case waiting, running, failed, unread, idle
        var id: Self { self }

        var title: String {
            switch self {
            case .waiting: String(localized: "Waiting for you")
            case .running: String(localized: "thread.kind.running", defaultValue: "Running")
            case .failed: String(localized: "Failed or interrupted")
            case .unread: String(localized: "thread.kind.unread", defaultValue: "Not read yet")
            case .idle: String(localized: "thread.kind.idle", defaultValue: "Idle")
            }
        }
    }

    /// `live`: the turn running now.
    init(_ conversation: Conversation, live: (phase: TurnPhase, tool: String?, detail: String?)?) {
        if let live {
            self = live.phase == .waitingPermission ? .permission : .running(phase: live.phase, tool: live.tool, detail: live.detail)
            return
        }
        if (conversation.waiting ?? 0) > 0 {
            self = .queued
            return
        }
        switch conversation.lastTurn?.outcome {
        case .error?: self = .failed(reason: conversation.lastTurn?.error)
        case .interrupted?: self = .interrupted
        case .done? where conversation.lastTurn?.asks == true: self = .question
        default: self = conversation.unread == true ? .unread : .idle
        }
    }

    var kind: Kind {
        switch self {
        case .permission, .question: .waiting
        case .running, .queued: .running
        case .failed, .interrupted: .failed
        case .unread: .unread
        case .idle: .idle
        }
    }

    var label: String {
        switch self {
        case .permission: String(localized: "Waiting for your permission")
        case .question: String(localized: "Waiting for your answer")
        case let .running(phase, tool, detail): TurnLabels.short(phase: phase, tool: tool, detail: detail)
        case .queued: String(localized: "waiting to start…")
        case .failed: String(localized: "thread.status.failed", defaultValue: "Failed")
        case .interrupted: String(localized: "thread.status.interrupted", defaultValue: "Interrupted")
        case .unread: String(localized: "thread.status.unread", defaultValue: "Finished, not read yet")
        case .idle: String(localized: "thread.status.idle", defaultValue: "Finished")
        }
    }
}

import Foundation

/// `-demo`: two Macs, one at hand and one asleep, whose settings can be changed like the real ones.
actor DemoComputers {
    static let shared = DemoComputers()

    private var list: [Computer]
    private var terminals = [TerminalInfo(id: "t-recipes", target: "mac-julie", targetName: "MacBook Pro", cols: 80, rows: 24, createdAt: Date().addingTimeInterval(-900))]

    init() {
        let now = Date()
        list = [
            Computer(
                id: "mac-julie", name: "MacBook Pro", platform: "macOS 26.1", online: true, createdAt: now.addingTimeInterval(-86400 * 12), lastSeenAt: now,
                access: .init(browser: true, terminal: true, commands: true), allows: ["browser", "terminal", "commands"]),
            Computer(
                id: "mac-studio", name: "Mac Studio", platform: "macOS 26.1", online: false, createdAt: now.addingTimeInterval(-86400 * 40),
                lastSeenAt: now.addingTimeInterval(-3600 * 9), access: .init(browser: false, terminal: true, commands: false)),
        ]
    }

    func all() -> [Computer] { list }
    func openTerminals() -> [TerminalInfo] { terminals }

    func update(id: String, _ change: ComputerChange) throws -> Computer {
        guard let index = list.firstIndex(where: { $0.id == id }) else { throw NuoError.notFound }
        if let name = change.name { list[index].name = name }
        if let on = change.browser { list[index].access.browser = on }
        if let on = change.terminal { list[index].access.terminal = on }
        if let on = change.commands { list[index].access.commands = on }
        return list[index]
    }

    func remove(id: String) { list.removeAll { $0.id == id } }

    func open(target: String) throws -> TerminalInfo {
        let name = target == TerminalInfo.gateway ? "nuo-server" : list.first { $0.id == target }?.name
        guard let name else { throw NuoError.notFound }
        let info = TerminalInfo(id: UUID().uuidString, target: target, targetName: name, cols: 80, rows: 24, createdAt: Date())
        terminals.append(info)
        return info
    }

    func close(id: String) { terminals.removeAll { $0.id == id } }
}

extension DemoBackend: NuoComputersAPI {
    func computers() async throws -> [Computer] { await DemoComputers.shared.all() }
    func createComputerCode() async throws -> ComputerCode { ComputerCode(code: "K7MPQ-4TWXR", expiresAt: Date().addingTimeInterval(600)) }
    func updateComputer(id: String, _ change: ComputerChange) async throws -> Computer { try await DemoComputers.shared.update(id: id, change) }
    func openTerminal(target: String, folder: String?, run: String?) async throws -> TerminalInfo { try await DemoComputers.shared.open(target: target) }
    func removeComputer(id: String) async throws { await DemoComputers.shared.remove(id: id) }
    func terminals() async throws -> [TerminalInfo] { await DemoComputers.shared.openTerminals() }
    func closeTerminal(id: String) async throws { await DemoComputers.shared.close(id: id) }
}

/// A tiny shell that answers a few commands, so the demo's terminal is not a picture.
@MainActor
final class DemoTerminalTransport: TerminalTransport {
    private let info: TerminalInfo
    private var continuation: AsyncStream<TerminalEvent>.Continuation?
    private var line = ""
    private var screen = ""

    init(info: TerminalInfo) { self.info = info }

    private var isGateway: Bool { info.target == TerminalInfo.gateway }
    private var prompt: String { "\u{1b}[32m\(isGateway ? "alex@nuo-server" : "alex@macbook-pro")\u{1b}[0m \u{1b}[34m~/Projects/recipes\u{1b}[0m % " }

    func connect() -> AsyncStream<TerminalEvent> {
        let (stream, continuation) = AsyncStream<TerminalEvent>.makeStream(bufferingPolicy: .unbounded)
        self.continuation = continuation
        let replay = Data(screen.utf8)
        continuation.yield(.reset(replay: replay.count))
        if screen.isEmpty {
            write(prompt)
            if info.id == "t-recipes" { send(Data("ls\rgit status\r".utf8)) }
        } else {
            continuation.yield(.output(replay))
        }
        return stream
    }

    func send(_ input: Data) {
        for character in String(decoding: input, as: UTF8.self) {
            switch character {
            case "\r", "\n":
                write("\r\n")
                run(line.trimmingCharacters(in: .whitespaces))
                line = ""
            case "\u{7f}":
                guard !line.isEmpty else { continue }
                line.removeLast()
                write("\u{8} \u{8}")
            case "\u{3}":
                line = ""
                write("^C\r\n" + prompt)
            default:
                guard character.unicodeScalars.allSatisfy({ $0.value >= 32 }) else { continue }
                line.append(character)
                write(String(character))
            }
        }
    }

    func resize(cols: Int, rows: Int) {}
    func ping() {}
    func disconnect() { continuation?.finish() }

    private func run(_ command: String) {
        switch command {
        case "": break
        case "exit":
            continuation?.yield(.exit(code: 0, error: nil))
            continuation?.finish()
            return
        case "clear": write("\u{1b}[2J\u{1b}[H")
        case "ls": write("README.md   \u{1b}[34mphotos\u{1b}[0m   \u{1b}[34mrecipes\u{1b}[0m   package.json\r\n")
        case "pwd": write((isGateway ? "/home/alex" : "/Users/alex") + "/Projects/recipes\r\n")
        case "uname": write((isGateway ? "Linux" : "Darwin") + "\r\n")
        case "git status": write("On branch feat/shopping-list\r\nnothing to commit, working tree clean\r\n")
        default: write("zsh: command not found: \(command.split(separator: " ").first ?? "")\r\n")
        }
        write(prompt)
    }

    private func write(_ text: String) {
        screen += text
        continuation?.yield(.output(Data(text.utf8)))
    }
}

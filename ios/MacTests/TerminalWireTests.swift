import Foundation
import Testing

struct TerminalWireTests {
    @Test func readsTheGatewaysMessages() {
        let reset = #"{"type":"reset","terminal":{"id":"t1","target":"gateway","targetName":"nuo-server","cols":80,"rows":24,"createdAt":"2026-12-03T09:00:00.000Z"},"replay":4096}"#
        #expect(TerminalWire.decode(reset) == .reset(replay: 4096))
        #expect(TerminalWire.decode(#"{"type":"exit","code":130}"#) == .exit(code: 130, error: nil))
        #expect(TerminalWire.decode(#"{"type":"exit","error":"the computer went offline"}"#) == .exit(code: nil, error: "the computer went offline"))
        #expect(TerminalWire.decode(#"{"type":"pong"}"#) == nil)
        #expect(TerminalWire.decode("not json") == nil)
    }

    @Test func sendsTheSizeAsNumbers() throws {
        let sent = try #require(try JSONSerialization.jsonObject(with: Data(TerminalWire.resize(cols: 120, rows: 40).utf8)) as? [String: Any])
        #expect(sent["type"] as? String == "resize")
        #expect(sent["cols"] as? Int == 120)
        #expect(sent["rows"] as? Int == 40)
    }

    @Test func sendsTheRefreshedTokenAsText() throws {
        let sent = try #require(try JSONSerialization.jsonObject(with: Data(TerminalWire.auth(#"to"ken-_1"#).utf8)) as? [String: Any])
        #expect(sent["type"] as? String == "auth")
        #expect(sent["accessToken"] as? String == #"to"ken-_1"#)
    }

    @Test func onlyTheReplayIsMuted() {
        var replay = TerminalReplay()
        replay.begin(6)
        // The replay rarely ends where a message does.
        var part = replay.take(Data("git ".utf8))
        #expect(part.replayed == Data("git ".utf8) && part.live.isEmpty)
        part = replay.take(Data("st\u{1b}[6n".utf8))
        #expect(part.replayed == Data("st".utf8))
        #expect(part.live == Data("\u{1b}[6n".utf8))
        #expect(replay.take(Data("ls".utf8)).live == Data("ls".utf8))
    }

    @Test func onlyAnUnclearRefusalRefreshesTheToken() {
        // Away from home, shell ended, access turned off, Mac asleep.
        for status in [403, 404, 409, 503] { #expect(!SocketRefusal.doubtsToken(status: status)) }
        for status in [401, 502, nil] { #expect(SocketRefusal.doubtsToken(status: status)) }
    }
}

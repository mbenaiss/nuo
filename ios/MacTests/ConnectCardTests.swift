import Foundation
import Testing

struct ConnectCardTests {
    @Test func aMissingGmailBecomesAConnectCard() {
        let text = """
        Gmail n'est pas encore connecté : connecte-le ici et je regarde tes mails.
        ::connect {"service":"gmail"}
        """
        #expect(ResponseBlockParser.parse(text) == [
            .paragraph("Gmail n'est pas encore connecté : connecte-le ici et je regarde tes mails."),
            .connect(ConnectPayload(service: "gmail", account: nil)),
        ])
    }

    @Test func anAccountToReconnectAndAGatewayConnectorAreKept() {
        #expect(ResponseBlockParser.parse(#"::connect {"service":"Calendar","account":"julie.martin@lumen.example"}"#) == [.connect(ConnectPayload(service: "calendar", account: "julie.martin@lumen.example"))])
        #expect(ResponseBlockParser.parse(#"::connect {"service":"trains"}"#) == [.connect(ConnectPayload(service: "trains", account: nil))])
    }

    @Test func whatTheServiceSentBackReachesTheGatewayUntouched() throws {
        let url = try #require(URL(string: "nuo://connector/connected?state=s-1&code=a%2Bb%2Fc&iss=https%3A%2F%2Fvigie.example.com"))
        let back = ConnectorSignInBack(url: url)
        #expect(back.state == "s-1")
        #expect(back.code == "a+b/c")
        #expect(back.iss == "https://vigie.example.com")
        #expect(back.error == nil)
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(back))
        let sent = try #require(json as? [String: String])
        #expect(sent.keys.sorted() == ["code", "iss", "state"])
    }

    @Test func aRefusedSignInKeepsItsReason() throws {
        let back = ConnectorSignInBack(url: try #require(URL(string: "nuo://connector/connected?state=s-1&error=access_denied")))
        #expect(back.code == nil)
        #expect(back.error == "access_denied")
    }

    @Test func aServiceThatIsNotANameStaysText() {
        let line = #"::connect {"service":"../secrets"}"#
        #expect(ResponseBlockParser.parse(line) == [.paragraph(line)])
        #expect(ResponseBlockParser.parse(#"::connect {}"#) == [.paragraph(#"::connect {}"#)])
    }
}

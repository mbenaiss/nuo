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

    @Test func aServiceThatIsNotANameStaysText() {
        let line = #"::connect {"service":"../secrets"}"#
        #expect(ResponseBlockParser.parse(line) == [.paragraph(line)])
        #expect(ResponseBlockParser.parse(#"::connect {}"#) == [.paragraph(#"::connect {}"#)])
    }
}

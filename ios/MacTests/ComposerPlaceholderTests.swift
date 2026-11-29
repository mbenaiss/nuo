import Testing

struct ComposerPlaceholderTests {
    @Test func offersAShorterHintWhenTheFullOneDoesNotFit() {
        let hints = ComposerPlaceholder.candidates(goalMode: false, hasCommands: true)
        #expect(hints == ["Message, /command or #tool", "Message or #tool", "Message"])
    }

    @Test func leavesOutCommandsWhenTheBotHasNone() {
        #expect(ComposerPlaceholder.candidates(goalMode: false, hasCommands: false) == ["Message or #tool", "Message"])
    }

    @Test func goalModeFallsBackToItsShortName() {
        #expect(ComposerPlaceholder.candidates(goalMode: true, hasCommands: true) == ["Goal: the expected result", "Goal"])
    }

    @Test func endsOnTheShortestHint() {
        for goal in [false, true] {
            for commands in [false, true] {
                let hints = ComposerPlaceholder.candidates(goalMode: goal, hasCommands: commands)
                #expect(hints.map(\.count) == hints.map(\.count).sorted(by: >))
            }
        }
    }
}

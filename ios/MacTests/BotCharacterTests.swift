import Testing

struct BotCharacterTests {
    @Test(arguments: [("✈️", BotCharacter.Shape.cloud), ("✈", .cloud), ("🏃", .kettlebell), ("🏠", .house), ("📝", .page), ("🍲", .pot), ("👕", .shirt), ("🛠️", .nut)])
    func theEmojiSaysTheJob(emoji: String, shape: BotCharacter.Shape) {
        #expect(BotCharacter(emoji: emoji, color: nil).shape == shape)
    }

    @Test func aBotWhoseEmojiSaysNothingIsGuessedFromItsName() {
        #expect(BotCharacter(emoji: "🫧", color: nil, name: "Santé").shape == .heart)
        #expect(BotCharacter(emoji: nil, color: nil, name: "Recettes du soir").shape == .pot)
    }

    @Test func aBotNothingDescribesKeepsTheSameCharacter() {
        let first = BotCharacter(emoji: "🫧", color: nil, name: "Zoé")
        #expect([.bubble, .pebble, .flower].contains(first.shape))
        #expect(BotCharacter(emoji: "🫧", color: nil, name: "Zoé") == first)
    }

    /// Choosing a character in the editor stores its emoji: it has to come back as the same drawing.
    @Test func theEmojiOfACharacterGivesItBack() {
        for shape in BotCharacter.Shape.allCases {
            #expect(BotCharacter(emoji: shape.emoji, color: nil).shape == shape)
        }
    }

    @Test func aPastelBecomesItsDeepColour() {
        #expect(BotCharacter(emoji: "✈️", color: "#E3F6E8").color == 0x2C9A58)
        #expect(BotCharacter(emoji: "✈️", color: "#e3f6e8").color == 0x2C9A58)
    }

    @Test func aColourThatSaysNothingLeavesTheCharacterItsOwn() {
        for color in ["#FFFFFF", "#808080", "", "blue"] {
            #expect(BotCharacter(emoji: "✈️", color: color).color == BotCharacter.Shape.cloud.color)
        }
    }

    @Test func anyOtherColourKeepsItsHueAndGoesDeepEnoughForWhiteEyes() throws {
        let deep = try #require(BotCharacter.vivid("#99CCFF"))
        let red = deep >> 16 & 0xFF, green = deep >> 8 & 0xFF, blue = deep & 0xFF
        #expect(red < green && green < blue && blue < 0xD0)
    }
}

import Foundation
import ImageIO
import Testing

struct BotIconTests {
    static let states: [BotCharacter.Eyes] = [.asleep, .awake, .working, .asking, .done]
    static let icons = BotIcon.Series.allCases.flatMap(\.icons)

    @Test func theIdOfAnIconGivesItBack() {
        #expect(Set(Self.icons.map(\.id)).count == 84)
        for icon in Self.icons { #expect(BotIcon(id: icon.id) == icon) }
    }

    @Test(arguments: [nil, "", "plush", "embroidery-coach", "plush-gardener", "plush-coach-awake"])
    func anIconThisVersionDoesNotKnowLeavesTheSilhouette(id: String?) {
        let character = BotCharacter(emoji: "🏃", color: nil, icon: id)
        #expect(character.icon == nil && character.shape == .kettlebell)
    }

    @Test(arguments: icons.filter(\.series.isPicture))
    func everyPictureActsTheFiveStates(icon: BotIcon) throws {
        for eyes in Self.states {
            let url = try #require(BotIconFiles.url(icon, eyes: eyes), "\(icon.id) \(eyes)")
            let source = try #require(CGImageSourceCreateWithURL(url as CFURL, nil))
            let image = try #require(CGImageSourceCreateImageAtIndex(source, 0, nil))
            #expect(image.width == 288 && image.height == 288)
            #expect(![.none, .noneSkipLast, .noneSkipFirst].contains(image.alphaInfo))
        }
    }

    @Test(arguments: icons.filter { !$0.series.isPicture })
    func everyDrawingActsTheFiveStates(icon: BotIcon) throws {
        let drawing = try #require(BotIconDrawing.all[icon.id])
        var faces: Set<[String]> = []
        for eyes in Self.states {
            let face = try #require(drawing.faces[eyes.fileName])
            faces.insert(face.map(\.d))
            for piece in drawing.body + face {
                let bounds = BotIconDrawing.path(piece.d).boundingRect
                #expect(!bounds.isEmpty || piece.stroke != nil)
                #expect(CGRect(x: -1, y: -1, width: 50, height: 50).contains(bounds), "\(icon.id) \(eyes)")
            }
        }
        #expect(faces.count == 5)
    }

    @Test func aBotsIconIsReadFromTheGateway() throws {
        let json = ##"{"name":"Coach","emoji":"🏃","icon":"plush-coach","color":"#E3F6E8","description":"","agent":"claude","model":"opus","instructions":"","toolServers":[],"permissionPolicy":"ask"}"##
        #expect(try JSONDecoder().decode(BotConfig.self, from: Data(json.utf8)).icon == "plush-coach")
    }
}

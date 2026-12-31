import Foundation

enum CalloutStyle: String {
    case info, success, warning, tip, error

    var symbol: String {
        switch self {
        case .info: "info.circle.fill"
        case .success: "checkmark.seal.fill"
        case .warning: "exclamationmark.triangle.fill"
        case .tip: "lightbulb.fill"
        case .error: "xmark.octagon.fill"
        }
    }

    var label: String {
        switch self {
        case .info: String(localized: "Info")
        case .success: String(localized: "Success")
        case .warning: String(localized: "Warning")
        case .tip: String(localized: "Tip")
        case .error: String(localized: "Error")
        }
    }
}

struct FactItem: Hashable {
    var key: String
    var value: String
}

struct CalloutPayload: Hashable {
    var style: CalloutStyle
    var title: String?
    var text: String
}

struct FactsPayload: Hashable {
    var title: String?
    var items: [FactItem]
}

struct EventPayload: Hashable {
    var title: String
    var date: String?
    var endDate: String?
    var location: String?
    var notes: String?
    var joinURL: String?
    var allDay: Bool = false
}

struct PlacePayload: Hashable {
    var name: String
    var address: String?
    var query: String?
    var category: String?
    var rating: String?
    var openStatus: String?
    var distance: String?
    var phone: String?
    var url: String?
    var latitude: Double?
    var longitude: Double?
}

struct ContactPayload: Hashable {
    var name: String
    var phone: String?
    var email: String?
    var organization: String?
}

struct WeatherHourPayload: Hashable {
    var time: String
    var temperature: String
    var symbol: String?
}

struct WeatherDayPayload: Hashable {
    var day: String
    var symbol: String?
    var low: Double?
    var high: Double?
    var rain: String?
}

struct WeatherPayload: Hashable {
    var location: String
    var temperature: String
    var condition: String
    var detail: String?
    var symbol: String?
    var high: String?
    var low: String?
    var hours: [WeatherHourPayload] = []
    var days: [WeatherDayPayload] = []
    var period: String?
}

struct StockPayload: Hashable {
    var symbol: String
    var name: String?
    var price: String?
    var change: String?
    var positive: Bool
    var source: String?
}

struct RoutePayload: Hashable {
    var from: String
    var to: String
    var duration: String?
    var distance: String?
    var transport: String?

    var mapsURL: URL? {
        var url = URLComponents(string: "https://maps.apple.com/")
        var items = [URLQueryItem(name: "saddr", value: from), URLQueryItem(name: "daddr", value: to)]
        switch transport {
        case "walking": items.append(URLQueryItem(name: "dirflg", value: "w"))
        case "transit": items.append(URLQueryItem(name: "dirflg", value: "r"))
        case "driving": items.append(URLQueryItem(name: "dirflg", value: "d"))
        default: break
        }
        url?.queryItems = items
        return url?.url
    }
}

struct MediaPayload: Hashable {
    var title: String
    var subtitle: String?
    var url: String?
    var symbol: String?
}

/// Where a value stands against its target: in it, behind, or off it.
enum CardTone: Hashable {
    case good, warn, bad

    init?(_ raw: String?) {
        switch raw?.lowercased() {
        case "good", "ok", "green", "success": self = .good
        case "warn", "warning", "orange", "late": self = .warn
        case "bad", "red", "alert", "danger": self = .bad
        default: return nil
        }
    }
}

struct MetricItem: Hashable {
    var label: String
    var value: String
    var detail: String?
    var tone: CardTone?
}

struct MetricsPayload: Hashable {
    var title: String?
    var symbol: String?
    var items: [MetricItem]
    var caption: String?
}

struct ChartPointPayload: Hashable {
    var label: String
    var value: Double
}

struct ChartSeriesPayload: Hashable {
    var name: String?
    var points: [ChartPointPayload]
}

/// A target range drawn behind the values; a single target has `low == high`.
struct ChartBand: Hashable {
    var low: Double
    var high: Double
}

struct ChartPayload: Hashable {
    static let maxSeries = 3

    var title: String?
    var symbol: String?
    var unit: String?
    /// "bar" (default), "line" or "area".
    var style: String?
    var series: [ChartSeriesPayload]
    var average: Double?
    var target: ChartBand?
    var caption: String?

    var isLine: Bool { ["line", "area"].contains((style ?? "bar").lowercased()) }

    /// Every x label once, a label only some series give placed right after the one it follows there: a day the
    /// first series skips must not move to the end of the axis.
    var labels: [String] {
        var merged: [String] = []
        for series in series {
            var previous: Int?
            for point in series.points {
                if let index = merged.firstIndex(of: point.label) {
                    previous = index
                } else {
                    let index = previous.map { $0 + 1 } ?? 0
                    merged.insert(point.label, at: index)
                    previous = index
                }
            }
        }
        return merged
    }

    /// Bars grow from zero. A line keeps to its values (a weight between 76 and 79 kg drawn from zero is flat),
    /// unless they already come close to zero.
    var yDomain: ClosedRange<Double> {
        var values = series.flatMap(\.points).map(\.value)
        if let target { values += [target.low, target.high] }
        if let average { values.append(average) }
        guard var low = values.min(), var high = values.max() else { return 0...1 }
        if !isLine || (low >= 0 && low < high * 0.35) { low = min(low, 0) }
        if high == low { high = low + max(abs(low) * 0.1, 1) }
        let pad = (high - low) * 0.08
        return (low == 0 ? 0 : low - pad)...(high + pad)
    }
}

/// At most `limit` labels spread from the first to the last, for an axis that can't fit them all.
enum ChartAxis {
    static func labels(_ all: [String], limit: Int) -> [String] {
        guard all.count > limit, limit >= 2 else { return all }
        let step = Double(all.count - 1) / Double(limit - 1)
        return (0..<limit).map { all[Int((Double($0) * step).rounded())] }
    }
}

struct RingItem: Hashable {
    var label: String
    var value: Double
    var target: Double
    var unit: String?

    var progress: Double { target > 0 ? value / target : 0 }
}

struct RingsPayload: Hashable {
    static let maxItems = 4

    var title: String?
    var items: [RingItem]
    var caption: String?
}

struct NowPlayingPayload: Hashable {
    var title: String
    var artist: String?
    var album: String?
    var artwork: String?
    var isPlaying: Bool
    var url: String?
}

struct PhotosPayload: Hashable {
    var title: String?
    var subtitle: String?
    var urls: [String]
}

struct ImagePayload: Hashable {
    var url: String
    var caption: String?
    var aspect: Double?
}

struct FlightPayload: Hashable {
    var number: String?
    var airline: String?
    var date: String?
    var fromCode: String
    var fromCity: String?
    var toCode: String
    var toCity: String?
    var departure: String?
    var arrival: String?
    var departureTerminal: String?
    var arrivalTerminal: String?
    var gate: String?
    var seats: String?
    var status: String?
    var statusKind: String?
    var actions: [CardAction] = []
    /// `::flight {"mode": "train", …}` or `::train`: the same card for a train (station names, platform).
    var isTrain = false
    /// Opened on tap (`nuo://data/voyages/:id` for a trip the gateway follows).
    var url: String?
}

struct CardAction: Hashable {
    var label: String
    var url: String?
    /// Sent back to the bot as a prompt when there is no URL.
    var prompt: String?
}

struct ProductPayload: Hashable {
    var barcode: String
    var portion: Double?
}

/// `::articles`: things to buy that a bot found, swiped side by side or compared in a list.
struct ArticlesPayload: Hashable {
    var title: String?
    var items: [ArticlePayload]
}

struct ArticleColor: Hashable {
    var name: String
    /// `#1E1E23`, for the swatch; without it only the name shows.
    var hex: UInt32?
}

struct ArticlePayload: Hashable {
    var name: String
    var brand: String?
    /// As the shop writes it, currency included.
    var price: String?
    /// The price before a discount.
    var oldPrice: String?
    var badge: String?
    var image: String?
    var url: String?
    var colors: [ArticleColor] = []
    var facts: [FactItem] = []
    var note: String?

    /// Percentage off (40 for 78 € instead of 130 €), when both prices can be read and the old one is higher.
    var discount: Int? {
        guard let now = price.flatMap(Self.amount), let before = oldPrice.flatMap(Self.amount), now > 0, before > now else { return nil }
        let percent = Int(((before - now) / before * 100).rounded())
        return percent > 0 ? percent : nil
    }

    var colorNames: String? { colors.isEmpty ? nil : colors.map(\.name).joined(separator: ", ") }

    var link: URL? {
        guard let url, let link = URL(string: url), ["http", "https"].contains(link.scheme?.lowercased()) else { return nil }
        return link
    }

    /// `1 099,90 €`, `$1,099.90` or `65 €` → the number; nil for a range or several prices.
    static func amount(_ text: String) -> Double? {
        let numbers = text.matches(of: #/[0-9](?:[0-9.,\s]*[0-9])?/#)
        guard numbers.count == 1, let number = numbers.first else { return nil }
        let digits = number.output.filter { !$0.isWhitespace }
        // A last separator followed by one or two digits starts the cents; any other one groups thousands.
        if let mark = digits.lastIndex(where: { $0 == "." || $0 == "," }) {
            let cents = digits[digits.index(after: mark)...]
            if cents.count <= 2 { return Double("\(digits[..<mark].filter(\.isNumber)).\(cents)") }
        }
        return Double(digits.filter(\.isNumber))
    }

    /// Shops give `//cdn.shop.example/…` or plain http addresses; the app only loads images over https.
    static func secureImage(_ url: String) -> String {
        if url.hasPrefix("//") { return "https:" + url }
        if url.hasPrefix("http://"), !url.contains("/api/media/") { return "https://" + url.dropFirst("http://".count) }
        return url
    }
}

/// `::inspirations`: photos the user chooses from, before the bot searches for anything.
struct InspirationsPayload: Hashable {
    var title: String?
    var items: [InspirationPayload]

    /// The board as a question whose options are the photos' numbers: it is answered and read back like one.
    var question: QuestionPayload {
        QuestionPayload(question: title ?? String(localized: "Which ones do you like?"), options: items.map(\.id), multiple: true)
    }
}

struct InspirationPayload: Hashable, Identifiable {
    /// Its number, as the bot knows the photo.
    var id: String
    var image: String
    /// "Pinterest", "Instagram"…
    var source: String?
    var url: String?
    var caption: String?

    var link: URL? {
        guard let url, let link = URL(string: url), ["http", "https"].contains(link.scheme?.lowercased()) else { return nil }
        return link
    }
}

/// `::outfits`: looks made of the clothes of the user's wardrobe (the `garde_robe` collection).
struct OutfitsPayload: Hashable {
    var title: String?
    var items: [OutfitPayload]
}

struct OutfitPayload: Hashable {
    var id: String?
    var title: String
    var occasion: String?
    var note: String?
    var pieces: [OutfitPiecePayload]
    /// What it would need and the user does not have.
    var missing: [String] = []

    /// What the user tells the bot from the card, which then counts the pieces as worn.
    var wearing: String { String(localized: "I'm wearing the outfit “\(title)”") }
}

struct OutfitPiecePayload: Hashable {
    var id: String?
    var name: String
    var image: String?

    var link: URL? { id.flatMap { URL(string: "nuo://data/garde_robe/\($0)") } }
}

/// `::ideas`: some of the ideas the user saved, brought back because they fit what they asked.
struct IdeasPayload: Hashable {
    var title: String?
    var items: [IdeaPayload]
}

struct IdeaPayload: Hashable {
    var id: String
    var title: String
    var subject: String?
    var image: String?
    /// Why this one, now.
    var why: String?

    var link: URL? { URL(string: "nuo://ideas/\(id)") }
}

struct CosmeticFlag: Hashable {
    var name: String
    var risk: IngredientRisk
}

struct CosmeticPayload: Hashable {
    var barcode: String
    var name: String
    var brand: String?
    var image: String?
    var score: Int?
    var flagged: [CosmeticFlag]
}

struct ParcelEventPayload: Hashable {
    var label: String
    var at: Date?
    var location: String?
}

struct ParcelPayload: Hashable {
    var id: String?
    var number: String
    var label: String?
    var carrier: String?
    var status: String
    var statusLabel: String
    var lastEvent: String?
    var lastEventAt: Date?
    /// YYYY-MM-DD.
    var eta: String?
    var url: String?
    var events: [ParcelEventPayload]
}

/// System line persisted in history, e.g. a context compaction.
struct NoticePayload: Hashable {
    var kind: String
    var text: String
    var beforeTokens: Int?
    var afterTokens: Int?
}

/// `::artifact`: a file a bot wrote (HTML page, PDF, spreadsheet…), published by the gateway under `/api/media/…`.
struct ArtifactPayload: Hashable {
    var title: String
    var name: String
    var mime: String?
    var size: Int?
    /// Nil while the turn runs: the gateway publishes the file when the answer ends.
    var url: String?
    var error: String?

    private var ext: String { (name as NSString).pathExtension.lowercased() }

    /// Shown in Nuo's own web view; the rest goes to Quick Look.
    var isWebPage: Bool { ["html", "htm", "svg"].contains(ext) || mime == "text/html" }

    /// A card for Apple Wallet, which the iPhone offers to add.
    var isWalletPass: Bool { ext == "pkpass" || mime == "application/vnd.apple.pkpass" }

    /// A 3D part: drawn in the card, then turned around in Nuo's own viewer.
    var isModel: Bool { ModelFile.matches(name: name, mime: mime) }

    var symbol: String {
        switch ext {
        case "html", "htm": "safari"
        case "stl", "3mf", "obj", "step": "cube"
        case "pkpass": "wallet.pass"
        case "pdf": "doc.richtext"
        case "csv", "xlsx", "xls", "numbers": "tablecells"
        case "pptx", "key": "rectangle.on.rectangle"
        case "png", "jpg", "jpeg", "gif", "webp", "heic", "svg": "photo"
        case "md", "txt", "docx": "doc.text"
        case "zip": "doc.zipper"
        default: "doc"
        }
    }

    var detail: String {
        var parts = [name]
        if let size { parts.append(ByteCountFormatter.string(fromByteCount: Int64(size), countStyle: .file)) }
        return parts.joined(separator: " · ")
    }
}

/// `::question`: a choice the bot asks the user to make, answered from the card.
struct QuestionPayload: Hashable {
    var question: String
    var options: [String]
    var multiple = false

    /// Two short answers fit side by side.
    var isEitherOr: Bool { !multiple && options.count == 2 && options.allSatisfy { $0.count <= 14 } }
}

struct TablePayload: Hashable {
    var header: [String]
    var rows: [[String]]
}

/// `::conversation`: a conversation of any bot, opened on tap.
struct ConversationLinkPayload: Hashable {
    var id: String
    var botId: String?
    var title: String?
}

/// `::connect`: a service the request needs and the user has not connected (`gmail`, `calendar`, `drive`, or a gateway
/// connector such as `trains`), with a button that connects it right in the conversation.
struct ConnectPayload: Hashable {
    var service: String
    /// A Google account to sign in to again.
    var account: String?
}

/// `::email`: a Gmail draft a bot prepared, which the user reads, edits and sends from the card. Also the body of the
/// gateway's `GET|PUT /api/google/drafts/:id`.
struct EmailDraftPayload: Hashable, Codable, Sendable {
    var account: String
    var draftId: String
    var to: [String]
    var cc: [String]
    var bcc: [String]
    var subject: String
    var body: String

    /// `"Martin, Julie" <julie.martin@lumen.example>, compta@lumen.example` → two recipients: a comma between
    /// quotes belongs to a name.
    static func addresses(_ text: String) -> [String] {
        var parts: [String] = []
        var current = ""
        var quoted = false
        for character in text {
            if character == "\"" { quoted.toggle() }
            if (character == "," || character == ";") && !quoted {
                parts.append(current)
                current = ""
            } else {
                current.append(character)
            }
        }
        parts.append(current)
        return parts.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
    }
}

indirect enum ResponseBlock: Hashable {
    case heading(level: Int, text: String)
    case paragraph(String)
    case bulletList([String])
    case numberedSteps([String])
    case quote(String)
    case code(language: String?, body: String)
    case table(TablePayload)
    case divider
    case callout(CalloutPayload)
    case facts(FactsPayload)
    case event(EventPayload)
    case carousel([ResponseBlock])
    case place(PlacePayload)
    case contact(ContactPayload)
    case weather(WeatherPayload)
    case stock(StockPayload)
    case route(RoutePayload)
    case media(MediaPayload)
    case metrics(MetricsPayload)
    case chart(ChartPayload)
    case rings(RingsPayload)
    case nowPlaying(NowPlayingPayload)
    case photos(PhotosPayload)
    case image(ImagePayload)
    case flight(FlightPayload)
    case product(ProductPayload)
    case articles(ArticlesPayload)
    case inspirations(InspirationsPayload)
    case outfits(OutfitsPayload)
    case ideas(IdeasPayload)
    case cosmetic(CosmeticPayload)
    case parcel(ParcelPayload)
    case notice(NoticePayload)
    case artifact(ArtifactPayload)
    case conversation(ConversationLinkPayload)
    case email(EmailDraftPayload)
    case connect(ConnectPayload)
    case workout(WorkoutPayload)
    case meal(MealPayload)
    case recipe(RecipePayload)
    case home(HomePayload)
    /// Consecutive `::question` markers, asked one after the other in a single card.
    case questions([QuestionPayload])

    var isText: Bool {
        switch self {
        case .heading, .paragraph, .bulletList, .numberedSteps, .quote, .code, .table, .divider: true
        default: false
        }
    }

    /// What the card waits an answer to; nil for a card that asks nothing.
    var asked: [QuestionPayload]? {
        switch self {
        case let .questions(questions): questions
        case let .inspirations(board): [board.question]
        default: nil
        }
    }
}

enum ChartFormat {
    static func value(_ value: Double) -> String {
        value.formatted(.number.precision(.fractionLength(0...(abs(value) < 10 ? 1 : 0))).locale(.current))
    }
}

import Foundation

/// What the user picked for one `::question`: some of its options, their own words, or both.
struct QuestionAnswer: Hashable {
    var choices: [String] = []
    var other: String?

    var isEmpty: Bool { choices.isEmpty && (other ?? "").isEmpty }

    var text: String {
        (choices + [other].compactMap { $0?.nilIfEmpty }).joined(separator: ", ")
    }
}

/// The message a question card sends back, and the answers it can read again from that message.
enum QuestionReply {
    static let arrow = " → "

    /// A lone question is answered as the user would type it; a series puts each question before its answer so the
    /// bot knows which answer goes where. `named` does the same for one question, when its message holds other cards.
    static func message(for questions: [QuestionPayload], answers: [QuestionAnswer], named: Bool = false) -> String {
        guard named || questions.count > 1 else { return answers.first.map(\.text) ?? "" }
        return zip(questions, answers).map { question, answer in
            singleLine(question.question) + arrow + singleLine(answer.text)
        }
        .joined(separator: "\n")
    }

    /// The user's message that answers the card asking `questions`, nil while the card is still open.
    ///
    /// The only card of a message is answered by whatever the user says next. Text between the questions makes several
    /// `cards`, each answered on its own: by the first message naming one of its questions, sent or still `queued`. A
    /// next message that names none of them is a reply to the whole answer and closes them all.
    static func reply(to questions: [QuestionPayload], among cards: [[QuestionPayload]], in replies: [String], queued: [String] = []) -> String? {
        guard cards.count > 1 else { return replies.first }
        if let own = (replies + queued).first(where: { names(questions, in: $0) }) { return own }
        guard let next = replies.first, !cards.contains(where: { names($0, in: next) }) else { return nil }
        return next
    }

    /// The answers found in the user's reply, one per question; nil where the reply does not say. A bare « Oui » that
    /// fits several of the message's `cards` does not say which one it answers.
    static func answers(in reply: String, for questions: [QuestionPayload], among cards: [[QuestionPayload]] = []) -> [QuestionAnswer?] {
        guard questions.count == 1, !names(questions, in: reply) else {
            return questions.map { question in
                said(about: question, in: reply).map { said in
                    choices(in: said, options: question.options).map { QuestionAnswer(choices: $0) } ?? QuestionAnswer(other: said)
                }
            }
        }
        let fitting = cards.joined().filter { choices(in: reply, options: $0.options) != nil }
        guard fitting.count <= 1 else { return [nil] }
        return questions.map { question in choices(in: reply, options: question.options).map { QuestionAnswer(choices: $0) } }
    }

    private static func names(_ questions: [QuestionPayload], in reply: String) -> Bool {
        questions.contains { said(about: $0, in: reply) != nil }
    }

    /// What follows « question → » on the reply's line for that question.
    private static func said(about question: QuestionPayload, in reply: String) -> String? {
        let head = singleLine(question.question) + arrow
        for line in reply.components(separatedBy: .newlines) {
            guard let range = line.range(of: head, options: [.anchored, .caseInsensitive]) else { continue }
            return String(line[range.upperBound...]).trimmingCharacters(in: .whitespaces).nilIfEmpty
        }
        return nil
    }

    /// Reads `text` as options joined by ", ". Longest options first, so an option holding a comma still matches.
    static func choices(in text: String, options: [String]) -> [String]? {
        let candidates = options.sorted { $0.count > $1.count }
        var rest = Substring(text.trimmingCharacters(in: .whitespacesAndNewlines))
        var found: [String] = []
        while !rest.isEmpty {
            let match = candidates.lazy.compactMap { option -> (String, Substring)? in
                guard let range = rest.range(of: option, options: [.anchored, .caseInsensitive]) else { return nil }
                let after = rest[range.upperBound...]
                if after.isEmpty { return (option, after) }
                guard after.hasPrefix(",") else { return nil }
                return (option, after.dropFirst().drop(while: \.isWhitespace))
            }.first
            guard let (option, after) = match else { return nil }
            if !found.contains(option) { found.append(option) }
            rest = after
        }
        return found.isEmpty ? nil : found
    }

    /// The series format reads one question per line, so typed answers keep to one line there.
    static func singleLine(_ text: String) -> String {
        text.components(separatedBy: .newlines)
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
            .joined(separator: " ")
    }
}

extension InspirationsPayload {
    /// `<title> → 2, 5, more casual`: always with the title, so that the bot knows what the numbers are.
    func message(picked: Set<String>, comment: String, others: String?) -> String {
        let words = [comment.trimmingCharacters(in: .whitespacesAndNewlines).nilIfEmpty, others].compactMap { $0 }.joined(separator: ", ")
        let answer = QuestionAnswer(choices: items.map(\.id).filter(picked.contains), other: words.nilIfEmpty)
        return QuestionReply.message(for: [question], answers: [answer], named: true)
    }

    /// The photos a sent answer names, whatever is written after them.
    func picked(in reply: String, among cards: [[QuestionPayload]]) -> Set<String> {
        guard let answer = QuestionReply.answers(in: reply, for: [question], among: cards).first ?? nil else { return [] }
        guard answer.choices.isEmpty else { return Set(answer.choices) }
        let ids = Set(items.map(\.id))
        let parts = (answer.other ?? "").components(separatedBy: ",").map { $0.trimmingCharacters(in: .whitespaces) }
        return Set(parts.prefix { ids.contains($0) })
    }
}

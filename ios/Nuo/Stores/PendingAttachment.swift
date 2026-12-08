import Foundation

struct PendingAttachment: Identifiable, Equatable {
    let id = UUID()
    /// JPEG for an image, the raw bytes for a file.
    let data: Data
    let mime: String
    /// Set for a file, which the gateway saves in the bot's folder; nil for an image.
    let fileName: String?

    init(jpeg: Data) {
        data = jpeg
        mime = "image/jpeg"
        fileName = nil
    }

    init(file data: Data, name: String, mime: String) {
        self.data = data
        self.mime = mime
        fileName = name
    }
}

extension PendingAttachment {
    /// The gateway's limit for a file (images are re-encoded under 1.5 MB).
    static let maxFileBytes = 50_000_000
    /// An image is re-encoded under 1.5 MB, but its source still has to be read in memory first.
    static let maxImageSourceBytes = 100_000_000
    /// The gateway drops a socket message over 72 MB and base64 makes attachments 4/3 larger; the rest is margin
    /// for the prompt's text and JSON.
    static let maxEncodedBytes = 68_000_000

    /// As a prompt carries it.
    var outgoing: Attachment {
        Attachment(kind: fileName == nil ? "image" : "file", mime: mime, name: fileName,
                   size: fileName == nil ? nil : data.count, dataBase64: data.base64EncodedString(), url: nil)
    }

    /// Back from the encoded form a prompt carries, to put an unsent or queued message back in the composer.
    init?(restoring attachment: Attachment) {
        guard let base64 = attachment.dataBase64, let data = Data(base64Encoded: base64) else { return nil }
        if attachment.kind == "file" {
            self.init(file: data, name: attachment.name ?? String(localized: "file"), mime: attachment.mime)
        } else {
            self.init(jpeg: data)
        }
    }

    /// What to tell the user when the attachments would make the message too large for the gateway, nil when they fit.
    static func sizeProblem(of attachments: [Attachment]) -> String? {
        let encoded = attachments.reduce(0) { $0 + ($1.dataBase64?.utf8.count ?? 0) }
        guard encoded > maxEncodedBytes else { return nil }
        return String(localized: "Attachments too large: \(encoded / 1_000_000) MB once encoded, the limit is \(maxEncodedBytes / 1_000_000) MB per message. Remove a file.")
    }
}

#if os(iOS)
@preconcurrency import CoreNFC
import UIKit

/// The `nfc_*` tools: the iPhone shows its own reader sheet and the user holds a tag against the phone (docs/nfc-wallet.md).
/// iOS shows that sheet only for an app on screen.
@MainActor
final class AppleNFCTools {
    private let device: String
    private var exchange: NFCTagExchange?

    init(device: String) { self.device = device }

    /// False on an iPad and in the simulator.
    nonisolated static var isSupported: Bool { NFCTagReaderSession.readingAvailable }

    func perform(_ tool: String, _ args: DeviceToolArgs) async throws -> JSONValue {
        guard Self.isSupported else { throw DeviceToolError("\(device) ne lit pas les puces NFC.") }
        guard exchange == nil else { throw DeviceToolError("Une lecture ou une écriture NFC est déjà en cours sur \(device).") }
        let records = tool == "nfc_write" ? try NFCRecordCodec.parse(args) : nil
        guard UIApplication.shared.applicationState == .active else {
            throw DeviceToolError("Nuo n'est pas à l'écran sur \(device) : demande à l'utilisateur de l'ouvrir, puis réessaie.")
        }
        let exchange = NFCTagExchange(writing: records)
        self.exchange = exchange
        defer { self.exchange = nil }
        let answer: Result<JSONValue, any Error>
        do { answer = .success(try await exchange.run(message: Self.invitation(records))) } catch { answer = .failure(error) }
        await readerSheetClosed()
        return try answer.get()
    }

    /// The sheet stays up a moment after the tag and keeps Nuo inactive: a bot writing several tags in a row would be
    /// told that Nuo is not on screen.
    private func readerSheetClosed() async {
        for _ in 0..<20 where UIApplication.shared.applicationState != .active {
            try? await Task.sleep(for: .milliseconds(250))
        }
    }

    private static func invitation(_ records: [NFCRecord]?) -> String {
        guard let records, let first = records.first else { return String(localized: "Hold the tag near the top of your iPhone to read it.") }
        let shown = first.summary.count > 100 ? first.summary.prefix(99) + "…" : Substring(first.summary)
        let more = records.count > 1 ? " (+\(records.count - 1))" : ""
        return String(localized: "Hold the tag near the top of your iPhone. Its content will be replaced with: \(String(shown) + more)")
    }
}

/// One reader session, from its sheet to its answer. CoreNFC calls back on `queue`, where every property is read and written.
private final class NFCTagExchange: NSObject, NFCTagReaderSessionDelegate, @unchecked Sendable {
    private let queue = DispatchQueue(label: "nuo.nfc")
    private let records: [NFCRecord]?
    private var session: NFCTagReaderSession?
    private var continuation: CheckedContinuation<JSONValue, any Error>?
    /// What each tag held before the first try: a write cut halfway leaves it unreadable on the next one.
    private var previous: [Data: [NFCRecord]] = [:]
    private var failedReads: [Data: Int] = [:]

    /// A tag in the field, used on `queue` only like the rest.
    private struct Contact: @unchecked Sendable {
        let ndef: any NFCNDEFTag
        let kind: String
        let id: Data
    }

    init(writing records: [NFCRecord]?) { self.records = records }

    func run(message: String) async throws -> JSONValue {
        try await withCheckedThrowingContinuation { continuation in
            queue.async { [self] in
                self.continuation = continuation
                guard let session = NFCTagReaderSession(pollingOption: [.iso14443, .iso15693], delegate: self, queue: queue) else {
                    return finish(.failure(DeviceToolError("L'iPhone n'a pas pu ouvrir son lecteur NFC.")))
                }
                self.session = session
                session.alertMessage = message
                session.begin()
            }
        }
    }

    private func finish(_ result: Result<JSONValue, any Error>) {
        continuation?.resume(with: result)
        continuation = nil
    }

    // MARK: Session

    func tagReaderSessionDidBecomeActive(_ session: NFCTagReaderSession) {}

    func tagReaderSession(_ session: NFCTagReaderSession, didInvalidateWithError error: any Error) {
        self.session = nil
        let reason = switch (error as? NFCReaderError)?.code {
        case .readerSessionInvalidationErrorUserCanceled: "L'utilisateur a fermé le lecteur NFC : ne réessaie que s'il le demande."
        case .readerSessionInvalidationErrorSessionTimeout: "Aucune puce n'a été lue en une minute."
        case .readerSessionInvalidationErrorSystemIsBusy: "Le lecteur NFC de l'iPhone est occupé : réessaie dans un instant."
        default: "Le lecteur NFC s'est arrêté : \(error.localizedDescription)"
        }
        finish(.failure(DeviceToolError(reason)))
    }

    func tagReaderSession(_ session: NFCTagReaderSession, didDetect tags: [NFCTag]) {
        guard tags.count == 1, let tag = tags.first, let ndef = Self.ndef(tag) else {
            return retry(String(localized: "Several tags at once: hold only one near your iPhone."))
        }
        let (kind, id) = Self.describe(tag)
        let contact = Contact(ndef: ndef, kind: kind, id: id)
        session.connect(to: tag) { [self] error in
            guard error == nil else { return lost() }
            contact.ndef.queryNDEFStatus { [self] status, capacity, error in
                guard error == nil else { return lost() }
                if status == .notSupported { unformatted(contact) } else { read(contact, writable: status == .readWrite, capacity: capacity) }
            }
        }
    }

    private func unformatted(_ contact: Contact) {
        guard records == nil else {
            return refuse(String(localized: "This tag can't be written."), "Cette puce (\(contact.kind)) n'est pas au format NDEF ou est protégée : Nuo ne peut pas l'écrire.")
        }
        succeed(String(localized: "Tag read"), contact, ["ndef": .bool(false)])
    }

    private func read(_ contact: Contact, writable: Bool, capacity: Int) {
        contact.ndef.readNDEF { [self] message, error in
            // A blank tag answers with an error of its own rather than an empty message.
            let blank = (error as? NFCReaderError)?.code == .ndefReaderSessionErrorZeroLengthMessage
            guard message != nil || blank || canOverwriteUnread(contact) else { return lost() }
            let found = (message?.records ?? []).compactMap { NFCRecordCodec.decode(NDEFRecord(format: $0.typeNameFormat.rawValue, type: $0.type, payload: $0.payload)) }
            guard let records else {
                return succeed(String(localized: "Tag read"), contact, ["writable": .bool(writable), "capacity": .number(Double(capacity)), "records": .array(found.map(\.json))])
            }
            if previous[contact.id] == nil { previous[contact.id] = found }
            guard writable else {
                return refuse(String(localized: "This tag is locked."), "Cette puce est verrouillée en lecture seule : il en faut une autre.")
            }
            write(records, contact, capacity: capacity)
        }
    }

    /// Already read before a write that was cut, or left unreadable by an earlier one: a few failures in a row tell
    /// it from a tag that only moved.
    private func canOverwriteUnread(_ contact: Contact) -> Bool {
        guard records != nil else { return false }
        if previous[contact.id] != nil { return true }
        failedReads[contact.id, default: 0] += 1
        return failedReads[contact.id, default: 0] >= 4
    }

    private func write(_ records: [NFCRecord], _ contact: Contact, capacity: Int) {
        let content = NFCNDEFMessage(records: records.compactMap(NFCRecordCodec.encode).compactMap { record in
            NFCTypeNameFormat(rawValue: record.format).map { NFCNDEFPayload(format: $0, type: record.type, identifier: Data(), payload: record.payload) }
        })
        guard content.length <= capacity else {
            return refuse(String(localized: "This tag is too small."), "La puce tient \(capacity) octets et il en faut \(content.length) : raccourcis le contenu ou prends une puce plus grande.")
        }
        contact.ndef.writeNDEF(content) { [self] error in
            guard error == nil else { return lost() }
            var answer: [String: JSONValue] = ["capacity": .number(Double(capacity)), "written": .array(records.map(\.json))]
            if let replaced = previous[contact.id], !replaced.isEmpty { answer["replaced"] = .array(replaced.map(\.json)) }
            succeed(String(localized: "Tag written"), contact, answer)
        }
    }

    // MARK: Outcomes

    private func succeed(_ message: String, _ contact: Contact, _ answer: [String: JSONValue]) {
        let id = contact.id.map { String(format: "%02X", $0) }.joined(separator: ":")
        finish(.success(.object(answer.merging(["tag": .object(["type": .string(contact.kind), "id": .string(id)])]) { old, _ in old })))
        session?.alertMessage = message
        session?.invalidate()
    }

    private func refuse(_ shown: String, _ told: String) {
        finish(.failure(DeviceToolError(told)))
        session?.invalidate(errorMessage: shown)
    }

    /// The tag moved away: the sheet stays up and looks for it again until iOS closes it after a minute.
    private func lost() {
        retry(String(localized: "Contact lost: hold the tag still near the top of your iPhone."))
    }

    private func retry(_ message: String) {
        session?.alertMessage = message
        queue.asyncAfter(deadline: .now() + 0.5) { [self] in session?.restartPolling() }
    }

    // MARK: Tags

    private static func ndef(_ tag: NFCTag) -> (any NFCNDEFTag)? {
        switch tag {
        case let .miFare(tag): tag
        case let .iso7816(tag): tag
        case let .iso15693(tag): tag
        case let .feliCa(tag): tag
        @unknown default: nil
        }
    }

    private static func describe(_ tag: NFCTag) -> (String, Data) {
        switch tag {
        case let .miFare(tag):
            switch tag.mifareFamily {
            case .ultralight: ("MIFARE Ultralight / NTAG", tag.identifier)
            case .plus: ("MIFARE Plus", tag.identifier)
            case .desfire: ("MIFARE DESFire", tag.identifier)
            default: ("ISO 14443", tag.identifier)
            }
        case let .iso7816(tag): ("ISO 7816", tag.identifier)
        case let .iso15693(tag): ("ISO 15693", tag.identifier)
        case let .feliCa(tag): ("FeliCa", tag.currentIDm)
        @unknown default: ("NFC", Data())
        }
    }
}
#endif

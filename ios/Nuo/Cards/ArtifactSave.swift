import Foundation
#if os(macOS)
import AppKit
#endif

/// Saves a file attached to a message, under its own name. The iPhone saves through the share sheet instead.
enum ArtifactSave {
    /// The name the file is downloaded and saved under: the gateway's name as is, accents and spaces included.
    static func fileName(_ name: String) -> String {
        let last = (name.trimmingCharacters(in: .whitespacesAndNewlines) as NSString).lastPathComponent
        return last.isEmpty || last == "/" ? String(localized: "file") : last
    }

    /// Resolved: in the sandbox, Downloads is a link from the app's container to the user's own folder.
    static var defaultFolder: URL? {
        FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first?.resolvingSymlinksInPath()
    }

    /// Atomic: an existing file the save panel agreed to replace is never left half written.
    static func copy(_ file: URL, to destination: URL) throws {
        try Data(contentsOf: file).write(to: destination, options: .atomic)
    }

    #if os(macOS)
    /// Asks where to save the file, starting in Downloads; returns a message when the copy failed.
    @MainActor
    static func save(_ file: URL) async -> String? {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = file.lastPathComponent
        panel.directoryURL = defaultFolder
        panel.canCreateDirectories = true
        panel.isExtensionHidden = false
        let response: NSApplication.ModalResponse
        if let window = NSApp.keyWindow ?? NSApp.mainWindow {
            response = await panel.beginSheetModal(for: window)
        } else {
            response = panel.runModal()
        }
        guard response == .OK, let destination = panel.url else { return nil }
        do {
            try copy(file, to: destination)
            return nil
        } catch {
            return String(localized: "Couldn't save: \(error.localizedDescription)")
        }
    }
    #endif
}

/// What a page a bot made hands to the user's next message.
enum PageAsk {
    static let longest = 2000

    static func text(in body: Any) -> String? {
        guard let ask = (body as? [String: Any])?["ask"] as? String else { return nil }
        let text = ask.trimmingCharacters(in: .whitespacesAndNewlines)
        return text.isEmpty ? nil : String(text.prefix(longest))
    }

    /// After what the user had started to write.
    static func draft(_ draft: String, adding text: String) -> String {
        draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? text : draft + "\n" + text
    }
}

/// An object a page a bot made wants to show through the camera: a USDZ file.
struct PageModel {
    static let largest = 60_000_000

    let title: String
    let data: Data

    init?(_ body: Any) {
        guard let fields = body as? [String: Any], let text = fields["usdz"] as? String, text.utf8.count < Self.largest * 4 / 3,
              let data = Data(base64Encoded: text), data.starts(with: [0x50, 0x4B, 0x03, 0x04]) else { return nil }
        self.data = data
        title = (fields["title"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// The camera's screen shows the name of the file.
    func write() throws -> URL {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("models", isDirectory: true)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let name = String(title.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-").prefix(80))
        let file = directory.appendingPathComponent(name.isEmpty || name.hasPrefix(".") ? "part" : name).appendingPathExtension("usdz")
        try data.write(to: file, options: .atomic)
        return file
    }
}

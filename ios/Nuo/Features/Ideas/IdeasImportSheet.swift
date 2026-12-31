import SwiftUI
import UniformTypeIdentifiers

/// The posts already saved on Instagram, from the file it gives to whoever asks for their own data. No password, and
/// nothing read from the account.
struct IdeasImportSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var picking = false
    @State private var sending = false
    @State private var result: IdeaImport?
    @State private var error: String?
    private let store = IdeasStore.shared

    /// The gateway's limit (src/auth/gate.ts).
    private static let maxBytes = 64 << 20

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.lg) {
                    if let result {
                        WorkspaceEmptyState(
                            symbol: "checkmark", title: String(localized: "\(result.found) saved posts found"),
                            message: result.added == 0
                                ? String(localized: "They are all in your ideas already.")
                                : String(localized: "\(result.added) are new. Nuo reads them a few at a time, over a few hours or days, and tells you when it's done."),
                            mascot: .idle)
                        Button("Done") { dismiss() }.buttonStyle(InkButtonStyle())
                    } else {
                        Text("Instagram lets no app read what you saved, but it gives you the list yourself.")
                            .font(.subheadline).foregroundStyle(Color.text2)
                        VStack(alignment: .leading, spacing: Spacing.md) {
                            step(1, String(localized: "Ask Instagram for the file"),
                                 String(localized: "Settings, Accounts Center, “Your information and permissions”, then download or export your information. Choose only the saved items when it's offered, all time, JSON format."))
                            step(2, String(localized: "Wait for its message"),
                                 String(localized: "The file is ready in a few hours, sometimes days. Download it to Files: the link only lasts a few days."))
                            step(3, String(localized: "Choose the file here"),
                                 String(localized: "The zip as it is, no need to open it. Nuo only takes the links of your saved posts."))
                        }
                        .card()
                        if let error {
                            Label(error, systemImage: "exclamationmark.triangle.fill").font(.subheadline).foregroundStyle(Color.bad)
                        }
                        Button { picking = true } label: {
                            if sending { ProgressView().tint(Color.onInk) } else { Text("Choose the file") }
                        }
                        .buttonStyle(InkButtonStyle())
                        .disabled(sending)
                    }
                }
                .padding(Spacing.gutter)
            }
            .background(Color.canvas)
            .navigationTitle("Import my saved Reels")
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() }.tint(Color.ink) }
            }
            .fileImporter(isPresented: $picking, allowedContentTypes: [.zip, .json, .html]) { picked in
                switch picked {
                case let .success(url): Task { await send(url) }
                case let .failure(failure): error = failure.localizedDescription
                }
            }
        }
        #if os(macOS)
        .frame(width: 520, height: 560)
        #endif
    }

    private func step(_ number: Int, _ title: String, _ text: String) -> some View {
        HStack(alignment: .top, spacing: Spacing.sm) {
            Text(number, format: .number)
                .font(.subheadline.weight(.bold)).foregroundStyle(Color.text2)
                .frame(width: 28, height: 28).background(Color.chip, in: Circle())
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                Text(text).font(.subheadline).foregroundStyle(Color.text2)
            }
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func send(_ url: URL) async {
        guard let api = store.api else { return }
        sending = true
        error = nil
        defer { sending = false }
        do {
            let limit = Self.maxBytes
            let data = try await Task.detached(priority: .userInitiated) { () -> Data? in
                let scoped = url.startAccessingSecurityScopedResource()
                defer { if scoped { url.stopAccessingSecurityScopedResource() } }
                let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
                return size > limit ? nil : try Data(contentsOf: url)
            }.value
            guard let data else {
                error = String(localized: "This file is too large: ask Instagram again with only the saved items, without your photos and videos.")
                return
            }
            result = try await api.importIdeas(data)
            Haptics.success()
            await store.load()
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }
}

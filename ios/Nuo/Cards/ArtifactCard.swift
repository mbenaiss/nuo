#if os(iOS)
import ARKit
import PassKit
#endif
import QuickLook
import SwiftUI
import WebKit

struct ArtifactCard: View {
    let payload: ArtifactPayload
    @Environment(\.mediaLoader) private var loader
    @State private var file: URL?
    @State private var loading = false
    @State private var failure: String?
    @State private var showsPage = false
    @State private var quickLook: URL?
    @State private var model: PartModel?
    @State private var unreadableModel = false
    #if os(iOS)
    @State private var walletPage: FullPage?
    #endif
    @Environment(\.presentPage) private var presentPage

    var body: some View {
        VStack(spacing: Spacing.sm) {
            if showsModel { modelPicture }
            row
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card(padding: Spacing.sm)
        .contentShape(Rectangle())
        .onTapGesture { Task { await open() } }
        .accessibilityAddTraits(.isButton)
        .accessibilityHint(addsToWallet ? Text("Adds the card to Wallet") : Text("Opens the file"))
        .task(id: payload.url) { await download() }
        .task(id: file) { await readModel() }
        .sheet(isPresented: $showsPage) {
            if let file { page(file).view }
        }
        .quickLookPreview($quickLook)
        #if os(iOS)
        .sheet(item: $walletPage) { $0.view }
        #else
        .contextMenu {
            if payload.url != nil, payload.error == nil {
                Button("Save…", systemImage: "square.and.arrow.down") {
                    Task {
                        if file == nil { await download() }
                        if let file { await save(file) }
                    }
                }
            }
        }
        #endif
    }

    private var row: some View {
        HStack(spacing: Spacing.sm) {
            Image(systemName: payload.symbol)
                .font(.title3)
                .foregroundStyle(Color.accent)
                .frame(width: 40, height: 40)
                .background(Color.accentSoft, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
            VStack(alignment: .leading, spacing: 2) {
                Text(payload.title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink).lineLimit(2)
                Text(failure ?? payload.error ?? (payload.url == nil ? String(localized: "Preparing the file…") : detail))
                    .font(.caption)
                    .foregroundStyle(payload.error != nil || failure != nil ? Color.red : Color.text2)
                    .lineLimit(1)
                    .truncationMode(.middle)
            }
            Spacer(minLength: 0)
            if loading {
                ProgressView().controlSize(.small)
            } else if let file {
                #if os(macOS)
                Button { Task { await save(file) } } label: {
                    Image(systemName: "square.and.arrow.down").font(.body).foregroundStyle(Color.accent)
                }
                .buttonStyle(.plain)
                .help("Save…")
                .accessibilityLabel("Save “\(payload.title)”")
                #endif
                ShareLink(item: file) {
                    Image(systemName: "square.and.arrow.up").font(.body).foregroundStyle(Color.accent)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Share or save “\(payload.title)”")
            }
            if payload.error == nil { FavoriteButton(favorite: ResponseBlock.artifact(payload).favorite) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// Its height is reserved before the file arrives, so the conversation does not jump.
    private var modelPicture: some View {
        Group {
            if let file, let model { ModelPicture(file: file, model: model) } else { Color.chip }
        }
        .frame(height: 240)
        .frame(maxWidth: .infinity)
        .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
    }

    private var showsModel: Bool {
        payload.isModel && payload.url != nil && payload.error == nil && failure == nil && !unreadableModel
    }

    private func readModel() async {
        guard payload.isModel, let file else { return }
        do {
            model = try await PartModel.read(file)
        } catch {
            unreadableModel = true
        }
    }

    #if os(macOS)
    private func save(_ file: URL) async {
        failure = await ArtifactSave.save(file)
    }
    #endif

    private func open() async {
        guard payload.url != nil, payload.error == nil else { return }
        if file == nil { await download() }
        guard let file else { return }
        if addsToWallet { return await addToWallet(file) }
        guard payload.isWebPage || payload.isModel && !unreadableModel else { return quickLook = file }
        if let presentPage { presentPage(page(file)) } else { showsPage = true }
    }

    private func page(_ file: URL) -> FullPage {
        payload.isModel ? .model(title: payload.title, file: file) : .artifact(title: payload.title, file: file)
    }

    private var addsToWallet: Bool {
        #if os(iOS)
        payload.isWalletPass && WalletPassPage.isSupported
        #else
        false
        #endif
    }

    private var detail: String { addsToWallet ? String(localized: "Tap to add to Wallet") : [model.map { ModelSize.text($0.size) }, payload.detail].compactMap { $0 }.joined(separator: " · ") }

    private func addToWallet(_ file: URL) async {
        #if os(iOS)
        do {
            let pass = try PKPass(data: Data(contentsOf: file))
            if let presentPage { presentPage(.walletPass(pass)) } else { walletPage = .walletPass(pass) }
        } catch {
            failure = String(localized: "Wallet refuses this card: \(error.localizedDescription)")
        }
        #endif
    }

    /// Kept under the media id: the card shows again on every scroll without downloading again.
    private func download() async {
        guard file == nil, !loading, let url = payload.url, payload.error == nil else { return }
        let directory = FileManager.default.temporaryDirectory
            .appendingPathComponent("artifacts", isDirectory: true)
            .appendingPathComponent((url as NSString).lastPathComponent, isDirectory: true)
        let target = directory.appendingPathComponent(ArtifactSave.fileName(payload.name))
        if FileManager.default.fileExists(atPath: target.path) {
            file = target
            return
        }
        loading = true
        defer { loading = false }
        do {
            let data = try await loader.load(url)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try data.write(to: target, options: .atomic)
            file = target
            failure = nil
        } catch {
            failure = String(localized: "Download failed, tap to try again")
        }
    }
}

/// A page opened from a card of the chat. The chat screen shows it, not the card: the card sits in a lazy list that
/// drops it, with any sheet it holds, as soon as the conversation scrolls or moves.
enum FullPage: Identifiable {
    case artifact(title: String, file: URL)
    case diagram(MermaidDiagram)
    case model(title: String, file: URL)
    #if os(iOS)
    case walletPass(PKPass)
    #endif

    var id: String {
        switch self {
        case let .artifact(_, file), let .model(_, file): file.path
        case let .diagram(diagram): "diagram:\(diagram.svg.hashValue)"
        #if os(iOS)
        case let .walletPass(pass): "wallet:\(pass.passTypeIdentifier):\(pass.serialNumber)"
        #endif
        }
    }

    @MainActor @ViewBuilder var view: some View {
        switch self {
        case let .artifact(title, file): ArtifactPageView(title: title, file: file)
        case let .diagram(diagram): MermaidPageView(diagram: diagram)
        case let .model(title, file): ModelPageView(title: title, file: file)
        #if os(iOS)
        case let .walletPass(pass): WalletPassPage(pass: pass).ignoresSafeArea()
        #endif
        }
    }
}

extension EnvironmentValues {
    /// Opens a card's page from the screen that hosts the conversation (see `hostsFullPages`).
    @Entry var presentPage: ((FullPage) -> Void)?
    /// What a page a bot made hands to the user's next message: it is written in the composer, never sent.
    @Entry var askFromPage: ((String) -> Void)?
}

private struct FullPageHost: ViewModifier {
    let onAsk: (String) -> Void
    @State private var page: FullPage?

    func body(content: Content) -> some View {
        // Full screen on iPhone: a drag in the page scrolls it and never pulls a sheet down with it.
        #if os(iOS)
        content
            .environment(\.presentPage) { page = $0 }
            .fullScreenCover(item: $page) { $0.view.environment(\.askFromPage, ask) }
        #else
        content
            .environment(\.presentPage) { page = $0 }
            .sheet(item: $page) { $0.view.environment(\.askFromPage, ask) }
        #endif
    }

    private func ask(_ text: String) {
        page = nil
        onAsk(text)
    }
}

extension View {
    /// Shows the pages that the cards below open, so they stay up however the list under them changes.
    /// `onAsk` puts what a page asks for in the composer.
    func hostsFullPages(onAsk: @escaping (String) -> Void) -> some View { modifier(FullPageHost(onAsk: onAsk)) }
}

/// A web page or SVG from a bot, full screen, with sharing (which also saves it to Files).
struct ArtifactPageView: View {
    let title: String
    let file: URL
    @Environment(\.dismiss) private var dismiss
    @Environment(\.askFromPage) private var askFromPage

    var body: some View {
        NavigationStack {
            HTMLWebView(source: .file(file), onAsk: askFromPage, placesModels: true)
                .ignoresSafeArea(edges: .bottom)
                .navigationTitle(title)
                #if os(iOS)
                .navigationBarTitleDisplayMode(.inline)
                #endif
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Close") { dismiss() }
                    }
                    ToolbarItem(placement: .primaryAction) {
                        ShareLink(item: file) { Label("Share", systemImage: "square.and.arrow.up") }
                    }
                }
        }
        #if os(macOS)
        .frame(minWidth: 900, minHeight: 680)
        #endif
    }
}

/// Renders HTML in WebKit. Links leave for the browser: a bot's page never navigates Nuo's web view away.
struct HTMLWebView {
    enum Source: Equatable {
        case file(URL)
        case html(String)
    }

    let source: Source
    /// Lets the page write in the composer: `webkit.messageHandlers.nuo.postMessage({ ask: "…" })`.
    var onAsk: ((String) -> Void)?
    /// Lets the page show an object through the camera, on the iPhone and the iPad:
    /// `webkit.messageHandlers.nuoAR.postMessage({ title: "…", usdz: "<base64>" })`.
    var placesModels = false

    func makeCoordinator() -> Coordinator { Coordinator() }

    private func makeWebView(_ coordinator: Coordinator) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        if let onAsk {
            coordinator.onAsk = onAsk
            configuration.userContentController.add(coordinator, name: "nuo")
        }
        #if os(iOS)
        if placesModels { configuration.userContentController.add(coordinator, name: Coordinator.roomHandler) }
        #endif
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = coordinator
        #if os(iOS)
        webView.isOpaque = false
        webView.backgroundColor = .clear
        #else
        webView.setValue(false, forKey: "drawsBackground")
        #endif
        return webView
    }

    private func load(_ webView: WKWebView, _ coordinator: Coordinator) {
        guard coordinator.loaded != source else { return }
        coordinator.loaded = source
        switch source {
        case let .file(url): webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        case let .html(html): webView.loadHTMLString(html, baseURL: nil)
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        var loaded: Source?
        var onAsk: ((String) -> Void)?
        static let roomHandler = "nuoAR"
        #if os(iOS)
        fileprivate var placed: URL?
        #endif

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame else { return }
            #if os(iOS)
            if message.name == Self.roomHandler { return place(message) }
            #endif
            guard let text = PageAsk.text(in: message.body) else { return }
            onAsk?(text)
        }

        @MainActor
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            guard action.navigationType == .linkActivated, let url = action.request.url, url.scheme != "about" else { return .allow }
            if url.isFileURL, url.fragment != nil { return .allow }
            #if os(iOS)
            await UIApplication.shared.open(url)
            #else
            NSWorkspace.shared.open(url)
            #endif
            return .cancel
        }
    }
}

#if os(iOS)
extension HTMLWebView: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView { makeWebView(context.coordinator) }
    func updateUIView(_ webView: WKWebView, context: Context) { load(webView, context.coordinator) }
}
#else
extension HTMLWebView: NSViewRepresentable {
    func makeNSView(context: Context) -> WKWebView { makeWebView(context.coordinator) }
    func updateNSView(_ webView: WKWebView, context: Context) { load(webView, context.coordinator) }
}
#endif

#if os(iOS)
/// An object from a page, at its real size in the user's room: the camera opens, finds the table, and puts it there.
extension HTMLWebView.Coordinator: QLPreviewControllerDataSource {
    fileprivate func place(_ message: WKScriptMessage) {
        guard let model = PageModel(message.body), var host = message.webView?.window?.rootViewController else { return }
        while let above = host.presentedViewController { host = above }
        guard !(host is QLPreviewController), let file = try? model.write() else { return }
        placed = file
        let preview = QLPreviewController()
        preview.dataSource = self
        host.present(preview, animated: true)
    }

    func numberOfPreviewItems(in controller: QLPreviewController) -> Int { placed == nil ? 0 : 1 }

    func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> any QLPreviewItem {
        let item = ARQuickLookPreviewItem(fileAt: placed ?? URL(fileURLWithPath: "/"))
        // A part is worth seeing at the size it is printed.
        item.allowsContentScaling = false
        return item
    }
}
#endif

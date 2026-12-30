import SwiftUI
import WebKit

/// One exercise to open in 3D, with the line written under its name ("3 × 10 · 73 kg").
struct MuscuExercise3DTarget: Identifiable {
    let model: MuscuExercise3D
    let name: String
    let detail: String
    var id: String { name }
}

/// An exercise in 3D: the movement step by step, how to set the machine, the muscles at work. Full screen, because a
/// finger on the page turns the view and must not pull a sheet down with it.
struct MuscuExercise3DView: View {
    let target: MuscuExercise3DTarget
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ZStack(alignment: .top) {
            Exercise3DPage(model: target.model).ignoresSafeArea()
            HStack(spacing: Spacing.sm) {
                Button { dismiss() } label: {
                    Image(systemName: "xmark").font(.headline).foregroundStyle(.white).frame(width: 44, height: 44)
                }
                .glassEffect(.regular.interactive(), in: .circle)
                .accessibilityLabel("Close")
                VStack(alignment: .leading, spacing: 2) {
                    Text(target.name).font(.title3.weight(.bold)).foregroundStyle(.white)
                    Text(target.detail).font(.subheadline).foregroundStyle(.white.opacity(0.8))
                }
                .lineLimit(1)
                .accessibilityElement(children: .combine)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.top, Spacing.xs)
        }
        .background(Color.black)
        .preferredColorScheme(.dark)
    }
}

/// « 3D » on an exercise that has a 3D view.
struct MuscuExercise3DButton: View {
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Label { Text(verbatim: "3D") } icon: { Image(systemName: "rotate.3d") }
                .font(.caption.weight(.semibold))
                .foregroundStyle(Color.accentInk)
                .padding(.horizontal, Spacing.sm)
                .frame(minHeight: 32)
                .background(Color.accentSoft, in: .capsule)
                .frame(minWidth: 44, minHeight: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(PressableStyle())
        .accessibilityLabel("See in 3D")
    }
}

/// The bundled page: it reads nothing from the network.
private struct Exercise3DPage: UIViewRepresentable {
    let model: MuscuExercise3D

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        // The app's own language, which may differ from the device's.
        let language = Bundle.main.preferredLocalizations.first?.hasPrefix("fr") == true ? "fr" : "en"
        configuration.userContentController.addUserScript(WKUserScript(
            source: "window.nuoExercise = { id: '\(model.rawValue)', language: '\(language)' }",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.isOpaque = false
        webView.backgroundColor = .black
        // Only the page's own panel scrolls.
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.navigationDelegate = context.coordinator
        #if DEBUG
        webView.isInspectable = true
        #endif
        if let page = Bundle.main.url(forResource: "exercise-3d", withExtension: "html") {
            webView.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        }
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        /// iOS ends the page's process when memory runs short, for example behind another app.
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }
    }
}

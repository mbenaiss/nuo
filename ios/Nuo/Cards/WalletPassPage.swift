#if os(iOS)
import PassKit
import SwiftUI

/// Apple's own sheet to see a card and add it to Wallet, from a `.pkpass` a bot made (docs/nfc-wallet.md).
struct WalletPassPage: UIViewControllerRepresentable {
    let pass: PKPass
    @Environment(\.dismiss) private var dismiss

    static var isSupported: Bool { PKAddPassesViewController.canAddPasses() }

    func makeCoordinator() -> Coordinator { Coordinator { dismiss() } }

    func makeUIViewController(context: Context) -> UIViewController {
        guard let controller = PKAddPassesViewController(pass: pass) else {
            // The page is full screen: left empty, it would have no way out.
            Task { dismiss() }
            return UIViewController()
        }
        controller.delegate = context.coordinator
        return controller
    }

    func updateUIViewController(_ controller: UIViewController, context: Context) {}

    final class Coordinator: NSObject, PKAddPassesViewControllerDelegate {
        private let close: () -> Void

        init(close: @escaping () -> Void) { self.close = close }

        func addPassesViewControllerDidFinish(_ controller: PKAddPassesViewController) { close() }
    }
}
#endif

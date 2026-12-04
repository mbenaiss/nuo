import SwiftUI
import UIKit

/// The lock screen in a window of its own, above the sheets, covers and alerts that the one drawn over the root leaves
/// in sight.
struct LockWindow: UIViewRepresentable {
    let lock: AppLock

    func makeUIView(context: Context) -> LockWindowHost { LockWindowHost(lock: lock) }

    func updateUIView(_ host: LockWindowHost, context: Context) { host.locked = lock.showsLock }
}

final class LockWindowHost: UIView {
    var locked = false {
        didSet { if locked != oldValue { update() } }
    }

    private let lock: AppLock
    private var lockWindow: UIWindow?
    private weak var appWindow: UIWindow?

    init(lock: AppLock) {
        self.lock = lock
        super.init(frame: .zero)
        isUserInteractionEnabled = false
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        update()
    }

    private func update() {
        guard locked, let window, let scene = window.windowScene else { return hide() }
        guard lockWindow == nil else { return }
        let screen = UIHostingController(rootView: LockScreen(lock: lock))
        screen.view.backgroundColor = .clear
        screen.view.accessibilityViewIsModal = true
        let above = UIWindow(windowScene: scene)
        above.windowLevel = .alert + 1
        above.overrideUserInterfaceStyle = traitCollection.userInterfaceStyle
        above.rootViewController = screen
        window.endEditing(true)
        window.accessibilityElementsHidden = true
        above.makeKeyAndVisible()
        appWindow = window
        lockWindow = above
    }

    private func hide() {
        guard let lockWindow else { return }
        lockWindow.isHidden = true
        self.lockWindow = nil
        appWindow?.accessibilityElementsHidden = false
        appWindow?.makeKey()
    }
}

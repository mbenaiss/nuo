import SwiftUI

/// iOS 27 never finishes laying out the return to a page with a large title left scrolled at exactly the top margin of
/// the window (62 points on an iPhone 17 Pro, 20 on an iPhone SE): the app spins at 100 % and has to be killed, whether
/// the return comes from the back button, the edge swipe or the code. One pixel away, nothing happens. To see it again:
/// set `contentOffset.y` of the conversations to `-window.safeAreaInsets.top`, open one, come back.
enum LargeTitleReturn {
    /// Where a page left at `offset` has to be instead, or nil when it can stay there.
    nonisolated static func clearOffset(_ offset: CGFloat, topMargin: CGFloat, pixel: CGFloat) -> CGFloat? {
        guard topMargin > 0, pixel > 0, abs(offset + topMargin) < pixel / 2 else { return nil }
        return pixel - topMargin
    }
}

extension View {
    /// Goes on each page of a navigation stack that can show a large title, the first one included.
    func clearsLargeTitleReturn() -> some View {
        #if os(iOS)
        background(LargeTitleReturnProbe().accessibilityHidden(true))
        #else
        self
        #endif
    }
}

#if os(iOS)
/// A covered page leaves the window, and enters it again right before the transition back: the one moment that comes
/// after everything that could have moved it, with no finger on it.
private struct LargeTitleReturnProbe: UIViewRepresentable {
    func makeUIView(context: Context) -> ProbeView { ProbeView() }
    func updateUIView(_ view: ProbeView, context: Context) {}

    final class ProbeView: UIView {
        override init(frame: CGRect) {
            super.init(frame: frame)
            isUserInteractionEnabled = false
        }

        @available(*, unavailable)
        required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

        override func willMove(toWindow newWindow: UIWindow?) {
            super.willMove(toWindow: newWindow)
            guard let newWindow, let page else { return }
            var views = [page]
            while let view = views.popLast() {
                if let list = view as? UIScrollView, let clear = LargeTitleReturn.clearOffset(
                    list.contentOffset.y, topMargin: newWindow.safeAreaInsets.top, pixel: 1 / newWindow.traitCollection.displayScale) {
                    list.contentOffset.y = clear
                }
                views.append(contentsOf: view.subviews)
            }
        }

        private var page: UIView? {
            var responder = next
            while let current = responder {
                if let controller = current as? UIViewController, controller.parent is UINavigationController { return controller.view }
                responder = current.next
            }
            return nil
        }
    }
}
#endif

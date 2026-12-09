import Foundation
import UserNotifications
import WatchKit

/// Shows the « Enregistrement en pause » reminder as a banner with its sound even with Nuo on screen, but not the end of
/// a rest the rest screen shows.
final class WatchNotificationPresenter: NSObject, UNUserNotificationCenterDelegate, @unchecked Sendable {
    static let shared = WatchNotificationPresenter()

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        // On screen, the rest's own tap and « Back to it » already say it; wrist down, a second tap beats none.
        guard notification.request.identifier == WatchRest.notification else { return [.banner, .sound] }
        return await MainActor.run { WKApplication.shared().applicationState == .active } ? [] : [.banner, .sound]
    }
}

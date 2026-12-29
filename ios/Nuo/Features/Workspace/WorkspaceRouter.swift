import Foundation
import Observation
import SwiftUI

enum AppTab: Hashable {
    case bots, calendar, files, reminders
}

/// Screens of the Fichiers tab: collections, rows, dashboards and docs.
enum FilesRoute: Hashable {
    case collection(String)
    case row(collection: String, id: String)
    case dashboards
    case dashboard(String)
    case folder(String)
    case doc(String)
}

/// Selected tab and the navigation of the Fichiers and Rappels tabs (the Bots tab keeps `AppRouter`).
@MainActor
@Observable
final class WorkspaceRouter {
    static let shared = WorkspaceRouter()

    var tab: AppTab = .bots
    var filesPath: [FilesRoute] = []
    /// Reminder whose detail sheet should open (notification tap, `nuo://reminders/<id>`).
    var focusedReminder: String?
    /// Agenda item whose detail should open (`nuo://calendar/<id>`, widgets).
    var focusedAgendaItem: String?
    /// « Rendez-vous » should open (booking notification, `nuo://booking`).
    var showsBookings = false
    /// The shared browser should open (`nuo://browser`, « Connexion requise » notification).
    var showsBrowser = false
    /// The computer whose browser that screen shows, the gateway's own when nil.
    var browserComputer: String?
    /// The page that browser should show once it is connected (the preview of a project).
    var browserAddress: String?
    /// The terminals should open (`nuo://terminal`).
    var showsTerminal = false
    /// The one to bring to the front among them.
    var terminal: String?
    /// The git projects should open (`nuo://code`), on this worktree when there is one.
    var showsCode = false
    var codeWorktree: ConversationWorktree?
    /// Or on this repository.
    var codeRepository: String?
    /// The Muscu screen should open (`nuo://muscu`, the Coach's chat, the end of a rest).
    var showsMuscu = false
    /// The rest should show on the whole screen (one started in the Coach's chat).
    var showsRest = false
    /// The Mac's Réunions screen should open (meeting prompt without a calendar event).
    var showsMeetings = false
    /// The settings screen to open inside Settings (`nuo://settings/google`), taken by the settings view that shows it.
    var settingsSection: SettingsSection?

    /// Handles `nuo://data/<collection>[/<rowId>]`, `nuo://dashboard/<slug>`, `nuo://docs/<path>`,
    /// `nuo://reminders[/<id>]`, `nuo://calendar[/<itemId>]`, `nuo://booking`, `nuo://browser`, `nuo://terminal`, `nuo://code`, `nuo://ideas[/<id>]`, `nuo://settings[/<section>]` and `nuo://muscu[/session/<id>|/use/<name>|/add/<name>|/wod/<id>]`; other links
    /// are left to `AppRouter`.
    @discardableResult
    func open(url: URL) -> Bool {
        guard AppIdentity.isAppScheme(url.scheme), let host = url.host() else { return false }
        let parts = url.pathComponents.filter { $0 != "/" }
        switch host {
        case "data":
            var path: [FilesRoute] = []
            if let collection = parts.first {
                path.append(.collection(collection))
                if parts.count > 1 { path.append(.row(collection: collection, id: parts[1])) }
            }
            showFiles(path)
        case "dashboard":
            showFiles(parts.first.map { [.dashboard($0)] } ?? [])
        case "docs":
            let path = parts.joined(separator: "/")
            // A path with an extension is a file (`.md`, `.html`…); anything else a folder.
            let isFile = !(path as NSString).pathExtension.isEmpty
            showFiles(path.isEmpty ? [] : [isFile ? .doc(path) : .folder(path)])
        case "reminders":
            tab = .reminders
            // `project/<id>` and `area/<id>` ride along; RemindersView tells them from a reminder id.
            focusedReminder = parts.isEmpty ? nil : parts.joined(separator: "/")
        case "calendar":
            tab = .calendar
            focusedAgendaItem = parts.first
        case "booking":
            openBookings()
        case "browser":
            showsBrowser = true
        case "terminal":
            showsTerminal = true
        case "code":
            showsCode = true
        case "ideas":
            tab = .bots
            AppRouter.shared.openIdeas(id: parts.first)
        case "settings":
            tab = .bots
            settingsSection = SettingsSection(link: url)
            AppRouter.shared.path = [.settings]
        case "muscu":
            #if os(iOS)
            // From the lock screen activity: a rest with no session has no set to show on the Muscu screen, only its timer.
            if parts.isEmpty, showsRest || MuscuStore.shared.freeRest != nil {
                if !showsMuscu { showsRest = true }
                return true
            }
            // A swap or an extra during a session shows in the chat's bar: the chat stays on screen.
            let inChat = ["use", "add"].contains(parts.first ?? "") && MuscuStore.shared.running != nil
            if !inChat { showsMuscu = true }
            MuscuLink.handle(parts)
            #else
            showsMuscu = true
            #endif
        default:
            return false
        }
        return true
    }

    func showCode(_ worktree: ConversationWorktree?) {
        codeWorktree = worktree
        showsCode = true
    }

    func showRepository(_ id: String) {
        codeRepository = id
        showsCode = true
    }

    func showFiles(_ path: [FilesRoute]) {
        tab = .files
        filesPath = path
    }

    func openReminder(id: String) {
        tab = .reminders
        focusedReminder = id
    }

    func openAgendaItem(id: String) {
        tab = .calendar
        focusedAgendaItem = id
    }

    func openBookings() {
        tab = .calendar
        showsBookings = true
    }

    /// `-demoTab calendar|files|reminders` and `-demoRoute data/factures` open a screen at launch for screenshots.
    func applyDemo() {
        let arguments = ProcessInfo.processInfo.arguments
        guard arguments.contains("-demo") else { return }
        func value(_ name: String) -> String? {
            guard let index = arguments.firstIndex(of: name), index + 1 < arguments.count else { return nil }
            return arguments[index + 1]
        }
        switch value("-demoTab") {
        case "calendar": tab = .calendar
        case "files": tab = .files
        case "reminders": tab = .reminders
        default: break
        }
        if let route = value("-demoRoute"), let url = URL(string: "nuo://\(route)") {
            open(url: url)
        }
    }
}

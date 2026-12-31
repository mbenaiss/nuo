import AuthenticationServices
import SwiftUI

/// Google's consent page in a web authentication session, back to the app on the gateway's callback. Shared by
/// Settings, the Connecteurs screen and the `::connect` card of a conversation.
enum GoogleSignIn {
    /// Nil when the user closed the Google page.
    @MainActor static func run(api: any NuoGoogleAPI, services: [GoogleService], email: String?, session: WebAuthenticationSession) async throws -> GoogleConnectResult? {
        let start = try await api.connectGoogle(services: services, email: email)
        do {
            // The demo backend answers with the app's own callback: there is no Google page to open.
            let callback = AppIdentity.isAppScheme(start.url.scheme) ? start.url : try await session.authenticate(using: start.url, callbackURLScheme: "nuo")
            return GoogleConnectResult(url: callback)
        } catch let failure as ASWebAuthenticationSessionError where failure.code == .canceledLogin {
            return nil
        }
    }
}

/// Which services to grant; a reconnection starts from the account's current ones plus whatever is added.
struct GoogleConnectRequest: Identifiable {
    let account: GoogleAccount?
    var id: String { account?.email ?? "new" }
}

struct GoogleServicesSheet: View {
    let request: GoogleConnectRequest
    let onContinue: ([GoogleService]) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var selected: Set<GoogleService>

    init(request: GoogleConnectRequest, onContinue: @escaping ([GoogleService]) -> Void) {
        self.request = request
        self.onContinue = onContinue
        let current = Set(request.account?.grantedServices ?? [])
        _selected = State(initialValue: current.isEmpty ? Set(GoogleService.allCases) : current)
    }

    var body: some View {
        NavigationStack {
            GroupedList {
                Section {
                    ForEach(GoogleService.allCases) { service in
                        Toggle(isOn: Binding(get: { selected.contains(service) }, set: { on in
                            if on { selected.insert(service) } else { selected.remove(service) }
                        })) {
                            Label(service.label, systemImage: service.symbol)
                        }
                    }
                } header: {
                    Text(request.account?.email ?? String(localized: "Services"))
                } footer: {
                    Text("Google will ask you to pick the account, then to allow this access. Gmail: read, search, prepare and send (once you confirm). Drive: search and read your files. Calendar: read and create events.")
                }
                .cardRows()
            }
            #if os(iOS)
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .navigationTitle(request.account == nil ? String(localized: "Add an Account") : String(localized: "Reconnect"))
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.tint(Color.ink) }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Continue") { onContinue(GoogleService.allCases.filter { selected.contains($0) }) }
                        .disabled(selected.isEmpty)
                }
            }
        }
        #if os(iOS)
        .presentationDetents([.medium, .large])
        #else
        .frame(minWidth: 420, minHeight: 320)
        #endif
    }
}

struct GoogleAccountRow: View {
    let account: GoogleAccount
    let onReconnect: () -> Void
    let onDisconnect: () -> Void

    var body: some View {
        HStack(spacing: 12) {
            Text(String(account.email.prefix(1)).uppercased())
                .font(.headline)
                .foregroundStyle(Color.text2)
                .frame(width: 36, height: 36)
                .background(Color.chip, in: Circle())
            VStack(alignment: .leading, spacing: 5) {
                Text(account.email).foregroundStyle(Color.ink).lineLimit(1).truncationMode(.middle)
                HStack(spacing: 6) {
                    ForEach(account.grantedServices) { service in
                        Badge(text: service.label)
                    }
                    if account.grantedServices.isEmpty { Badge(text: String(localized: "No service")) }
                }
                if account.needsReconnect {
                    Text(account.lastError ?? String(localized: "Needs reconnecting")).font(.caption).foregroundStyle(Color.bad).lineLimit(2)
                }
            }
            Spacer(minLength: 0)
            Menu {
                Button("Reconnect", systemImage: "arrow.triangle.2.circlepath", action: onReconnect)
                Button("Disconnect", systemImage: "person.crop.circle.badge.minus", role: .destructive, action: onDisconnect)
            } label: {
                Image(systemName: account.needsReconnect ? "exclamationmark.circle.fill" : "ellipsis.circle")
                    .font(.title3)
                    .foregroundStyle(account.needsReconnect ? Color.bad : Color.text2)
            }
            .menuStyle(.borderlessButton)
            .fixedSize()
            .accessibilityLabel("Actions for \(account.email)")
        }
        .padding(.vertical, 2)
        .contextMenu {
            Button("Reconnect", systemImage: "arrow.triangle.2.circlepath", action: onReconnect)
            Button("Disconnect", systemImage: "person.crop.circle.badge.minus", role: .destructive, action: onDisconnect)
        }
    }
}

private extension View {
    /// Settings rows sit on cards on iPhone; the Mac's grouped form draws its own.
    @ViewBuilder func cardRows() -> some View {
        #if os(iOS)
        listRowBackground(Color.card)
        #else
        self
        #endif
    }
}

import SwiftUI

/// Quiet hours: the pushes of background work wait for the end of the night and come as one summary.
struct QuietHoursSection: View {
    @Environment(SessionStore.self) private var session
    @State private var hours = QuietHours.standard
    @State private var loaded = false
    @State private var error: String?

    private var api: (any NuoQuietHoursAPI)? { session.api as? any NuoQuietHoursAPI }

    var body: some View {
        if api != nil {
            Section {
                Toggle("Quiet hours", isOn: binding(\.enabled)).tint(Color.accent)
                if hours.enabled {
                    DatePicker("Starts at", selection: time(\.start), displayedComponents: .hourAndMinute)
                    DatePicker("Ends at", selection: time(\.end), displayedComponents: .hourAndMinute)
                }
                if let error {
                    Text(error).font(.footnote).foregroundStyle(Color.bad)
                }
            } footer: {
                Text("Between these times, scheduled tasks, emails, webhooks and parcel updates stay quiet. One summary arrives when the quiet hours end. Security alerts and replies to your messages always come through.")
            }
            .disabled(!loaded)
            .task { await load() }
        }
    }

    private func binding(_ key: WritableKeyPath<QuietHours, Bool>) -> Binding<Bool> {
        Binding(get: { hours[keyPath: key] }, set: { value in
            hours[keyPath: key] = value
            Task { await save() }
        })
    }

    private func time(_ key: WritableKeyPath<QuietHours, String>) -> Binding<Date> {
        Binding(get: { QuietTime.date(hours[keyPath: key]) }, set: { date in
            hours[keyPath: key] = QuietTime.string(from: date)
            Task { await save() }
        })
    }

    private func load() async {
        guard let api else { return }
        do {
            hours = try await api.quietHours()
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
        loaded = true
    }

    private func save() async {
        guard let api, hours.isValid else { return }
        do {
            hours = try await api.setQuietHours(hours.patch())
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }
}

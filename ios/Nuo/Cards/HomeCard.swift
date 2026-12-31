import SwiftUI

/// `::home`: alerts first, then the rooms, the devices and the day's energy.
struct HomeCard: View {
    let payload: HomePayload

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            CardHeader(symbol: "house.fill", title: payload.title ?? String(localized: "Home"),
                       subtitle: [payload.summary, payload.updated].compactMap { $0 }.joined(separator: " · ").nilIfEmpty)
            if !payload.alerts.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    ForEach(Array(payload.alerts.enumerated()), id: \.offset) { _, alert in HomeAlertRow(alert: alert) }
                }
            }
            if !payload.rooms.isEmpty || !payload.devices.isEmpty {
                VStack(spacing: 0) {
                    ForEach(Array(payload.rooms.enumerated()), id: \.offset) { position, room in
                        if position > 0 { Divider().overlay(Color.line) }
                        HomeRoomRow(room: room)
                    }
                    ForEach(Array(payload.devices.enumerated()), id: \.offset) { position, device in
                        if position > 0 || !payload.rooms.isEmpty { Divider().overlay(Color.line) }
                        HomeDeviceRow(device: device)
                    }
                }
            }
            if let energy = payload.energy { HomeEnergyView(energy: energy) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card()
    }
}

private struct HomeAlertRow: View {
    let alert: HomeAlert

    var body: some View {
        let tint = style.tint
        HStack(alignment: .firstTextBaseline, spacing: Spacing.xs) {
            Image(systemName: symbol).font(.subheadline.weight(.semibold)).foregroundStyle(tint)
            VStack(alignment: .leading, spacing: 2) {
                Text(alert.text).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                if let detail = alert.detail {
                    Text(inlineMarkdown(detail)).font(.caption).foregroundStyle(Color.text2)
                }
            }
            .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .combine)
    }

    private var style: CalloutStyle {
        switch alert.level {
        case "critical", "error", "danger", "alarm", "high": .error
        case "info", "notice", "low": .info
        case "ok", "success", "resolved": .success
        default: .warning
        }
    }

    private var symbol: String {
        if let symbol = alert.symbol { return symbol }
        let kind = alert.kind ?? ""
        let words: [(String, String)] = [
            ("window", "window.vertical.open"), ("door", "door.left.hand.open"), ("leak", "drop.fill"), ("water", "drop.fill"),
            ("smoke", "smoke.fill"), ("fire", "flame.fill"), ("co2", "aqi.high"), ("air", "aqi.high"), ("lock", "lock.open.fill"),
            ("battery", "battery.25percent"), ("power", "bolt.fill"), ("temperature", "thermometer.high"),
        ]
        return words.first { kind.contains($0.0) }?.1 ?? style.symbol
    }
}

/// Humidity, CO₂ and temperature on one line, each under the one of the room above.
private struct HomeRoomRow: View {
    let room: HomeRoom
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 4)) : AnyLayout(HStackLayout(spacing: Spacing.sm))
        layout {
            VStack(alignment: .leading, spacing: 1) {
                Text(room.name).font(.body).foregroundStyle(Color.ink).lineLimit(2)
                if room.heating == true || room.target != nil {
                    Text([room.heating == true ? String(localized: "Heating") : nil, room.target.map { String(localized: "Target \($0.line())") }]
                        .compactMap { $0 }.joined(separator: " · "))
                        .font(.caption).foregroundStyle(Color.text2)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            HStack(alignment: .firstTextBaseline, spacing: Spacing.sm) {
                if let humidity = room.humidity {
                    Text(humidity.line(maxFraction: 0))
                        .foregroundStyle(Color.text2)
                        .accessibilityLabel(String(localized: "Humidity \(humidity.line(maxFraction: 0))"))
                }
                if let co2 = room.co2 {
                    Text(co2.line(maxFraction: 0))
                        .foregroundStyle(co2Tint(co2.number))
                        .frame(minWidth: 66, alignment: .trailing)
                        .accessibilityLabel(Text(verbatim: "CO₂ \(co2.line(maxFraction: 0))"))
                }
                if let temperature = room.temperature {
                    Text(temperature.line())
                        .font(.body.weight(.semibold).monospacedDigit())
                        .foregroundStyle(Color.ink)
                        .frame(minWidth: 52, alignment: .trailing)
                }
            }
            .font(.footnote.monospacedDigit())
            .lineLimit(1)
            // The name gives way: otherwise half the row is its own and the readings are cut.
            .layoutPriority(1)
        }
        .padding(.vertical, 11)
        .accessibilityElement(children: .combine)
    }

    /// Indoor CO₂: past 1,000 ppm the air wants renewing, past 1,500 it is poor.
    private func co2Tint(_ ppm: Double?) -> Color {
        guard let ppm else { return Color.text2 }
        if ppm >= 1500 { return .bad }
        if ppm >= 1000 { return .accentInk }
        return Color.text2
    }
}

private struct HomeDeviceRow: View {
    let device: HomeDevice

    var body: some View {
        HStack(spacing: Spacing.sm) {
            Text(device.name).font(.body).foregroundStyle(Color.ink)
            Spacer(minLength: Spacing.xs)
            Text(detail).font(.subheadline).foregroundStyle(device.isOn == true ? Color.ink : Color.text2).multilineTextAlignment(.trailing)
        }
        .fixedSize(horizontal: false, vertical: true)
        .padding(.vertical, 11)
        .accessibilityElement(children: .combine)
    }

    private var detail: String {
        let state = device.state ?? device.isOn.map {
            $0 ? String(localized: "card.home.on", defaultValue: "On") : String(localized: "card.home.off", defaultValue: "Off")
        }
        // A no-break space keeps the dot with the state when the room wraps to the next line.
        return [state, device.room].compactMap { $0 }.joined(separator: "\u{00A0}· ")
    }
}

private struct HomeEnergyView: View {
    let energy: HomeEnergy

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            Kicker(text: String(localized: "Energy"), tint: Color.text2)
            TileGrid(minimum: 92) {
                if let today = energy.today { StatTile(label: String(localized: "Today"), quantity: today) }
                if let now = energy.now { StatTile(label: String(localized: "Right now"), quantity: now) }
                if let cost = energy.cost { StatTile(label: String(localized: "Cost"), value: cost) }
            }
            if let note = energy.note {
                Text(note).font(.caption).foregroundStyle(Color.text2)
            }
        }
    }
}

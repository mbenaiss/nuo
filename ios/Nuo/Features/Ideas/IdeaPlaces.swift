import MapKit
import SwiftUI

/// The places of a post on one map, numbered in its order. A post only names them: Maps finds where they are, and one
/// it does not find stays in the list without a number on the map.
struct IdeaPlaces: View {
    let places: [IdeaDetails.Place]
    @State private var found: [Int: CLLocationCoordinate2D] = [:]
    @State private var camera: MapCameraPosition = .automatic
    @State private var searched = false

    init(places: [IdeaDetails.Place]) { self.places = places }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            SectionHeader(title: "Places")
            if !searched || !found.isEmpty {
                Map(position: $camera) {
                    ForEach(found.keys.sorted(), id: \.self) { index in
                        if let coordinate = found[index] {
                            Annotation(places[index].name, coordinate: coordinate) {
                                Text(index + 1, format: .number)
                                    .font(.footnote.weight(.bold)).foregroundStyle(.white)
                                    .frame(width: 28, height: 28).background(Color.accent, in: Circle())
                                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
                            }
                        }
                    }
                }
                .frame(height: 240)
                .clipShape(RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: Radius.lg, style: .continuous).strokeBorder(Color.line))
            }
            VStack(spacing: 0) {
                ForEach(Array(places.enumerated()), id: \.offset) { index, place in
                    row(index, place)
                    if index < places.count - 1 { Divider().overlay(Color.line).padding(.leading, 40) }
                }
            }
            .card(padding: Spacing.sm)
        }
        .task(id: places) { await locate() }
    }

    private func row(_ index: Int, _ place: IdeaDetails.Place) -> some View {
        Button {
            Haptics.tap()
            open(index, place)
        } label: {
            HStack(alignment: .top, spacing: Spacing.sm) {
                Text(index + 1, format: .number)
                    .font(.footnote.weight(.bold)).foregroundStyle(Color.accentInk)
                    .frame(width: 26, height: 26).background(Color.accentSoft, in: Circle())
                VStack(alignment: .leading, spacing: 2) {
                    Text(place.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                    if !place.area.isEmpty { Text(place.area).font(.footnote).foregroundStyle(Color.text2) }
                    if let why = place.why { Text(why).font(.footnote).foregroundStyle(Color.text2) }
                }
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: Spacing.xs)
                Image(systemName: "map").font(.subheadline).foregroundStyle(Color.text3).accessibilityLabel("Open in Maps")
            }
            .padding(.vertical, Spacing.xs)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func open(_ index: Int, _ place: IdeaDetails.Place) {
        var components = URLComponents()
        components.scheme = "https"
        components.host = "maps.apple.com"
        components.path = "/"
        components.queryItems = [URLQueryItem(name: "q", value: place.query)]
        if let at = found[index] { components.queryItems?.append(URLQueryItem(name: "sll", value: "\(at.latitude),\(at.longitude)")) }
        if let url = components.url { PlatformApp.open(url) }
    }

    /// One after the other: Maps refuses too many searches at once.
    private func locate() async {
        found = [:]
        searched = false
        for (index, place) in places.enumerated() {
            let request = MKLocalSearch.Request()
            request.naturalLanguageQuery = place.query
            if let item = try? await MKLocalSearch(request: request).start().mapItems.first { found[index] = item.location.coordinate }
            if Task.isCancelled { return }
        }
        searched = true
        camera = .automatic
    }
}

import Foundation

/// The 3D part a bot drew in the demo: a round planter, turned from its profile into an STL file.
enum DemoPlanter {
    static let path = "/api/media/demo-planter.stl"

    static var answer: String {
        String(localized: "demo.planter.answer", defaultValue: "Here's the planter: 3 mm walls, a rim to lift it by, and it prints without supports.")
            + "\n::artifact {\"title\":\"" + String(localized: "Mint planter") + "\",\"name\":\"planter.stl\",\"mime\":\"model/stl\",\"size\":\(stl.count),\"url\":\"\(path)\"}"
    }

    /// Radius and height in mm, from the center of the base, up the outside, then down the inside.
    private static let profile: [(radius: Float, height: Float)] = [
        (0, 0), (36, 0), (39, 3), (51, 78), (55, 80), (55, 92), (52, 92), (48, 80), (36, 4), (0, 4),
    ]

    static let stl: Data = {
        let sides = 96
        func point(_ ring: Int, _ side: Int) -> [Float] {
            let angle = Float(side % sides) / Float(sides) * 2 * .pi
            return [profile[ring].radius * cos(angle), profile[ring].radius * sin(angle), profile[ring].height]
        }
        var facets: [[[Float]]] = []
        for ring in 0..<profile.count - 1 {
            for side in 0..<sides {
                let (a, b) = (point(ring, side), point(ring, side + 1))
                let (c, d) = (point(ring + 1, side + 1), point(ring + 1, side))
                if profile[ring].radius > 0 { facets.append([a, b, c]) }
                if profile[ring + 1].radius > 0 { facets.append([a, c, d]) }
            }
        }
        var data = Data(count: 80)
        withUnsafeBytes(of: UInt32(facets.count).littleEndian) { data.append(contentsOf: $0) }
        for facet in facets {
            for value in [Float](repeating: 0, count: 3) + facet.flatMap({ $0 }) {
                withUnsafeBytes(of: value.bitPattern.littleEndian) { data.append(contentsOf: $0) }
            }
            data.append(contentsOf: [0, 0])
        }
        return data
    }()
}

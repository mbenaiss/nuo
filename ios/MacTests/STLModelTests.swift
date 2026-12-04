import Foundation
import simd
import Testing

struct STLModelTests {
    /// A door wedge blank: a 120 × 40 × 22.5 mm block that does not sit on the origin.
    private static let low = SIMD3<Float>(-60, 10, 2)
    private static let high = SIMD3<Float>(60, 50, 24.5)

    private static let block: [[SIMD3<Float>]] = {
        func corner(_ x: Int, _ y: Int, _ z: Int) -> SIMD3<Float> {
            SIMD3(x == 0 ? low.x : high.x, y == 0 ? low.y : high.y, z == 0 ? low.z : high.z)
        }
        let quads = [
            [corner(0, 0, 0), corner(0, 1, 0), corner(1, 1, 0), corner(1, 0, 0)],
            [corner(0, 0, 1), corner(1, 0, 1), corner(1, 1, 1), corner(0, 1, 1)],
            [corner(0, 0, 0), corner(1, 0, 0), corner(1, 0, 1), corner(0, 0, 1)],
            [corner(1, 0, 0), corner(1, 1, 0), corner(1, 1, 1), corner(1, 0, 1)],
            [corner(1, 1, 0), corner(0, 1, 0), corner(0, 1, 1), corner(1, 1, 1)],
            [corner(0, 1, 0), corner(0, 0, 0), corner(0, 0, 1), corner(0, 1, 1)],
        ]
        return quads.flatMap { [[$0[0], $0[1], $0[2]], [$0[0], $0[2], $0[3]]] }
    }()

    private func binary(_ facets: [[SIMD3<Float>]], header: String = "cale-de-porte") -> Data {
        var data = Data(header.utf8) + Data(count: 80 - header.utf8.count)
        withUnsafeBytes(of: UInt32(facets.count).littleEndian) { data.append(contentsOf: $0) }
        for facet in facets {
            for point in [SIMD3<Float>.zero] + facet {
                for value in [point.x, point.y, point.z] {
                    withUnsafeBytes(of: value.bitPattern.littleEndian) { data.append(contentsOf: $0) }
                }
            }
            data.append(contentsOf: [0, 0])
        }
        return data
    }

    private func text(_ facets: [[SIMD3<Float>]]) -> Data {
        let body = facets.map { facet in
            "  facet normal 0 0 0\r\n    outer loop\r\n" + facet.map { "      vertex \($0.x) \($0.y) \($0.z)\r\n" }.joined() + "    endloop\r\n  endfacet\r\n"
        }
        return Data(("solid cale\r\n" + body.joined() + "endsolid cale\r\n").utf8)
    }

    @Test func binaryFileGivesTheSizeAndSharpEdges() throws {
        let model = try STLModel(binary(Self.block))
        #expect(model.size == SIMD3(120, 40, 22.5))
        #expect(model.center == SIMD3(0, 30, 13.25))
        #expect(model.triangleCount == 12)
        // Eight corners, each with the three flat sides that meet there.
        #expect(model.positions.count == 24)
        #expect(model.normals.allSatisfy { simd_reduce_max(simd_abs($0)) > 0.999 })
        // The normals point out of the block, whatever the file says.
        for (position, normal) in zip(model.positions, model.normals) {
            #expect(simd_dot(position - model.center, normal) > 0)
        }
    }

    @Test func textFileReadsLikeTheBinaryOne() throws {
        let (written, packed) = (try STLModel(text(Self.block)), try STLModel(binary(Self.block)))
        #expect(written.positions == packed.positions)
        #expect(written.indices == packed.indices)
    }

    @Test func binaryFileWhoseHeaderSaysSolidIsNotReadAsText() throws {
        #expect(try STLModel(binary(Self.block, header: "solid exported by a CAD program")).triangleCount == 12)
    }

    @Test func bytesAfterTheLastTriangleAreIgnored() throws {
        #expect(try STLModel(binary(Self.block) + Data("made in a slicer".utf8)).triangleCount == 12)
    }

    @Test func roundSideIsShadedSmooth() throws {
        let sides = 48
        func point(_ side: Int, _ height: Float) -> SIMD3<Float> {
            let angle = Float(side % sides) / Float(sides) * 2 * .pi
            return SIMD3(20 * cos(angle), 20 * sin(angle), height)
        }
        let tube = (0..<sides).flatMap { side in
            [[point(side, 0), point(side + 1, 0), point(side + 1, 30)], [point(side, 0), point(side + 1, 30), point(side, 30)]]
        }
        let model = try STLModel(binary(tube))
        #expect(model.positions.count == sides * 2)
        for (position, normal) in zip(model.positions, model.normals) {
            #expect(simd_dot(normal, simd_normalize(SIMD3(position.x, position.y, 0))) > 0.99)
        }
    }

    @Test func flatTrianglesAreDropped() throws {
        let sliver = [SIMD3<Float>(0, 0, 0), SIMD3(10, 0, 0), SIMD3(20, 0, 0)]
        #expect(try STLModel(binary(Self.block + [sliver])).triangleCount == 12)
        #expect(throws: STLModel.Failure.empty) { try STLModel(binary([sliver])) }
    }

    @Test func filesThatAreNotSTLAreRefused() {
        #expect(throws: STLModel.Failure.unreadable) { try STLModel(Data()) }
        #expect(throws: STLModel.Failure.unreadable) { try STLModel(Data("<!doctype html><title>404 Not Found</title>".utf8)) }
        #expect(throws: STLModel.Failure.unreadable) { try STLModel(Data("solid cale\nfacet\nvertex 1 2\nendsolid".utf8)) }
        // Cut during the download.
        #expect(throws: STLModel.Failure.unreadable) { try STLModel(binary(Self.block).prefix(300)) }
        var broken = Self.block
        broken[3][1].y = .nan
        #expect(throws: STLModel.Failure.unreadable) { try STLModel(binary(broken)) }
    }
}

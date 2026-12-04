import Compression
import Foundation
import simd
import Testing

struct PartModelTests {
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
        let model = try PartModel(binary(Self.block))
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
        let (written, packed) = (try PartModel(text(Self.block)), try PartModel(binary(Self.block)))
        #expect(written.positions == packed.positions)
        #expect(written.surfaces == packed.surfaces)
    }

    @Test func binaryFileWhoseHeaderSaysSolidIsNotReadAsText() throws {
        #expect(try PartModel(binary(Self.block, header: "solid exported by a CAD program")).triangleCount == 12)
    }

    @Test func bytesAfterTheLastTriangleAreIgnored() throws {
        #expect(try PartModel(binary(Self.block) + Data("made in a slicer".utf8)).triangleCount == 12)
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
        let model = try PartModel(binary(tube))
        #expect(model.positions.count == sides * 2)
        for (position, normal) in zip(model.positions, model.normals) {
            #expect(simd_dot(normal, simd_normalize(SIMD3(position.x, position.y, 0))) > 0.99)
        }
    }

    @Test func flatTrianglesAreDropped() throws {
        let sliver = [SIMD3<Float>(0, 0, 0), SIMD3(10, 0, 0), SIMD3(20, 0, 0)]
        #expect(try PartModel(binary(Self.block + [sliver])).triangleCount == 12)
        #expect(throws: PartModel.Failure.empty) { try PartModel(binary([sliver])) }
    }

    @Test func damagedFilesAreRefused() {
        #expect(throws: PartModel.Failure.unreadable) { try PartModel(Data()) }
        #expect(throws: PartModel.Failure.unreadable) { try PartModel(Data("<!doctype html><title>404 Not Found</title>".utf8)) }
        #expect(throws: PartModel.Failure.unreadable) { try PartModel(Data("solid cale\nfacet\nvertex 1 2\nendsolid".utf8)) }
        // Cut during the download.
        #expect(throws: PartModel.Failure.unreadable) { try PartModel(binary(Self.block).prefix(300)) }
        var broken = Self.block
        broken[3][1].y = .nan
        #expect(throws: PartModel.Failure.unreadable) { try PartModel(binary(broken)) }
    }

    // MARK: OBJ

    @Test func objFacesAreCutIntoTriangles() throws {
        let text = """
        # Cale de porte
        o cale
        v -60 10 2
        v 60 10 2
        v 60 50 2
        v -60 50 2
        v -60 10 24.5
        v 60 10 24.5
        v 60 50 24.5
        v -60 50 24.5
        vn 0 0 -1
        usemtl gris
        f 4//1 3//1 2//1 1//1
        f -4 -3 -2 -1
        f 1/1/1 2/2/1 6/3/1 5/4/1
        f 2 3 7 6
        f 3 4 8 7
        f 4 1 5 8
        """
        for text in [text, text.replacingOccurrences(of: "\n", with: "\r\n") + "\r\n"] {
            let model = try PartModel(Data(text.utf8))
            #expect(model.size == SIMD3(120, 40, 22.5))
            #expect(model.triangleCount == 12)
            #expect(model.surfaces.map(\.color) == [nil])
            for (position, normal) in zip(model.positions, model.normals) {
                #expect(simd_dot(position - model.center, normal) > 0)
            }
        }
    }

    @Test func damagedOBJFilesAreRefused() {
        let corners = "v 0 0 0\nv 10 0 0\nv 0 10 0\n"
        #expect(throws: PartModel.Failure.empty) { try PartModel(Data(corners.utf8)) }
        for line in ["f 1 2 4", "f 0 1 2", "f 1 2", "f a b c", "v 1 2", "v 1 2 3mm", "v 1 2 nan"] {
            #expect(throws: PartModel.Failure.unreadable, "\(line)") { try PartModel(Data((corners + "f 1 2 3\n" + line).utf8)) }
        }
    }

    // MARK: 3MF

    /// A ZIP archive, deflated or stored, with its sizes in ZIP64 form or not.
    private func package(_ files: [(path: String, text: String)], deflated: Bool = true, long: Bool = false) -> Data {
        func bytes(_ value: Int, _ count: Int) -> [UInt8] { (0..<count).map { UInt8(truncatingIfNeeded: value >> ($0 * 8)) } }
        var archive: [UInt8] = []
        var directory: [UInt8] = []
        for (path, text) in files {
            let content = [UInt8](text.utf8)
            let packed = deflated ? [UInt8](unsafeUninitializedCapacity: content.count + 64) { output, count in
                count = compression_encode_buffer(output.baseAddress!, content.count + 64, content, content.count, nil, COMPRESSION_ZLIB)
            } : content
            let start = archive.count
            let method = deflated ? 8 : 0
            archive += bytes(0x0403_4B50, 4) + bytes(20, 2) + bytes(0, 2) + bytes(method, 2) + bytes(0, 8)
            archive += bytes(packed.count, 4) + bytes(content.count, 4) + bytes(path.utf8.count, 2) + bytes(0, 2) + Array(path.utf8) + packed
            let extra = long ? bytes(1, 2) + bytes(24, 2) + bytes(content.count, 8) + bytes(packed.count, 8) + bytes(start, 8) : []
            directory += bytes(0x0201_4B50, 4) + bytes(45, 2) + bytes(20, 2) + bytes(0, 2) + bytes(method, 2) + bytes(0, 8)
            directory += bytes(long ? 0xFFFF_FFFF : packed.count, 4) + bytes(long ? 0xFFFF_FFFF : content.count, 4)
            directory += bytes(path.utf8.count, 2) + bytes(extra.count, 2) + bytes(0, 10) + bytes(long ? 0xFFFF_FFFF : start, 4)
            directory += Array(path.utf8) + extra
        }
        let start = archive.count
        archive += directory
        if long {
            let record = archive.count
            archive += bytes(0x0606_4B50, 4) + bytes(44, 8) + bytes(45, 2) + bytes(45, 2) + bytes(0, 8)
            archive += bytes(files.count, 8) + bytes(files.count, 8) + bytes(directory.count, 8) + bytes(start, 8)
            archive += bytes(0x0706_4B50, 4) + bytes(0, 4) + bytes(record, 8) + bytes(1, 4)
        }
        archive += bytes(0x0605_4B50, 4) + bytes(0, 4) + bytes(long ? 0xFFFF : files.count, 2) + bytes(long ? 0xFFFF : files.count, 2)
        archive += bytes(directory.count, 4) + bytes(long ? 0xFFFF_FFFF : start, 4) + bytes(0, 2)
        return Data(archive)
    }

    /// A 10 mm cube standing on the origin, its faces listed bottom first.
    private func cube(_ attributes: (Int) -> String = { _ in "" }) -> String {
        let vertices = (0..<8).map { #"<vertex x="\#($0 & 1 == 0 ? 0 : 10)" y="\#($0 & 2 == 0 ? 0 : 10)" z="\#($0 & 4 == 0 ? 0 : 10)"/>"# }
        let faces = [(0, 2, 3), (0, 3, 1), (4, 5, 7), (4, 7, 6), (0, 1, 5), (0, 5, 4), (1, 3, 7), (1, 7, 5), (3, 2, 6), (3, 6, 7), (2, 0, 4), (2, 4, 6)]
        let triangles = faces.enumerated().map { #"<triangle v1="\#($1.0)" v2="\#($1.1)" v3="\#($1.2)" \#(attributes($0))/>"# }
        return "<mesh><vertices>" + vertices.joined() + "</vertices><triangles>" + triangles.joined() + "</triangles></mesh>"
    }

    private func document(_ resources: String, _ items: String, unit: String = "millimeter") -> String {
        """
        <?xml version="1.0" encoding="UTF-8"?>
        <!-- <model> made for <the> test -->
        <model unit="\(unit)" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06">
        <resources>\(resources)</resources><build>\(items)</build></model>
        """
    }

    private func part(_ resources: String, _ items: String, unit: String = "millimeter") -> Data {
        package([("3D/3dmodel.model", document(resources, items, unit: unit))])
    }

    private func triangles(_ model: PartModel) -> [UInt32?: Int] {
        Dictionary(uniqueKeysWithValues: model.surfaces.map { ($0.color, $0.indices.count / 3) })
    }

    @Test(arguments: [(true, false), (false, false), (true, true)])
    func packageOpensHoweverItIsWritten(deflated: Bool, long: Bool) throws {
        let model = try PartModel(package([
            ("_rels/.rels", #"<Relationships><Relationship Target="/3D/Support.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>"#),
            ("3D/support.model", document(#"<object id="1" type="model">\#(cube())</object>"#, #"<item objectid="1"/>"#)),
        ], deflated: deflated, long: long))
        #expect(model.size == SIMD3(10, 10, 10))
        #expect(triangles(model) == [nil: 12])
    }

    @Test func partsArePlacedTurnedAndScaled() throws {
        // In centimetres: a cube of 100 mm, and its mirror image 300 mm further, half as high.
        let model = try PartModel(part(
            #"<object id="1">\#(cube())</object><object id="2"><components><component objectid="1" transform="-1 0 0 0 1 0 0 0 0.5 0 0 0"/></components></object>"#,
            #"<item objectid="1"/><item objectid="2" transform="1 0 0 0 1 0 0 0 1 40 0 0"/>"#, unit: "centimeter"))
        #expect(model.low == .zero)
        #expect(model.high == SIMD3(400, 100, 100))
        #expect(model.triangleCount == 24)
        for (position, normal) in zip(model.positions, model.normals) {
            let center = position.x < 200 ? SIMD3<Float>(50, 50, 50) : SIMD3(350, 50, 25)
            #expect(simd_dot(position - center, normal) > 0)
        }
    }

    @Test func materialsColourObjectsAndFaces() throws {
        let model = try PartModel(part(
            """
            <basematerials id="1"><base name="Terracotta" displaycolor="#C8553D"/><base name="Menthe" displaycolor="#7FB069FF"/></basematerials>
            <m:colorgroup id="5"><m:color color="#FFFFFF"/></m:colorgroup>
            <object id="2" pid="1" pindex="0">\(cube { [2, 3].contains($0) ? "p1=\"1\"" : $0 == 4 ? "pid=\"5\" p1=\"0\"" : "" })</object>
            """, #"<item objectid="2"/>"#))
        #expect(triangles(model) == [0xC8553D: 9, 0x7FB069: 2, 0xFFFFFF: 1])
    }

    @Test func slicerProjectGivesTheFilamentColours() throws {
        let settings = """
        <config>
          <object id="4"><metadata key="name" value="Cache-pot"/><metadata key="extruder" value="2"/>
            <part id="1" subtype="normal_part"><metadata key="extruder" value="0"/></part>
            <part id="2" subtype="normal_part"><metadata key="extruder" value="3"/></part>
            <part id="3" subtype="negative_part"/>
          </object>
        </config>
        """
        // Painted: the whole triangle in filament 1, then a triangle cut in four with three quarters in filament 3.
        let painted = cube { $0 == 0 ? #"paint_color="4""# : $0 == 1 ? #"paint_color="0C0C0C83""# : "" }
        let model = try PartModel(package([
            ("3D/3dmodel.model", document(
                """
                <object id="4"><components><component p:path="/3D/Objects/pot.model" objectid="1"/>
                <component p:path="/3D/Objects/pot.model" objectid="2" transform="1 0 0 0 1 0 0 0 1 0 0 10"/>
                <component p:path="/3D/Objects/pot.model" objectid="2" transform="1 0 0 0 1 0 0 0 1 0 0 90"/></components></object>
                """, #"<item objectid="4"/>"#)),
            ("3D/Objects/pot.model", document(#"<object id="1">\#(painted)</object><object id="2">\#(cube())</object>"#, "")),
            ("Metadata/model_settings.config", settings),
            ("Metadata/project_settings.config", ##"{"filament_colour": ["#161616", "#C8553D", "#7FB069FF"]}"##),
        ]))
        #expect(model.size == SIMD3(10, 10, 20))
        #expect(triangles(model) == [0x161616: 1, 0x7FB069: 13, 0xC8553D: 10])
    }

    @Test func slicedFileSaysWhyThereIsNothingToSee() {
        let file = package([("3D/3dmodel.model", document("", "")), ("Metadata/plate_1.gcode", "G28")])
        #expect(throws: PartModel.Failure.sliced) { try PartModel(file) }
        #expect(throws: PartModel.Failure.empty) { try PartModel(part("", "")) }
    }

    @Test func damaged3MFFilesAreRefused() {
        let good = part(#"<object id="1">\#(cube())</object>"#, #"<item objectid="1"/>"#)
        let broken = [
            good.prefix(good.count / 2),
            package([("[Content_Types].xml", "<Types/>")]),
            part(#"<object id="1">\#(cube())</object>"#, #"<item objectid="7"/>"#),
            part(#"<object id="1"><components><component objectid="1"/></components></object>"#, #"<item objectid="1"/>"#),
            part(#"<object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object>"#, ""),
            part(#"<object id="1"><mesh><vertices><vertex x="0" y="" z="0"/></vertices></mesh></object>"#, ""),
            part(#"<object id="1">\#(cube())</object>"#, #"<item objectid="1" transform="1 0 0"/>"#),
            package([("3D/3dmodel.model", "<model><resources><object id=\"1\"")]),
        ]
        for (index, file) in broken.enumerated() {
            #expect(throws: PartModel.Failure.unreadable, "file \(index)") { try PartModel(file) }
        }
    }

    @Test func componentsThatMultiplyWithoutEndAreRefused() {
        let levels = (2...12).map { id in
            "<object id=\"\(id)\"><components>" + String(repeating: "<component objectid=\"\(id - 1)\"/>", count: 10) + "</components></object>"
        }
        #expect(throws: PartModel.Failure.tooDetailed) {
            try PartModel(part("<object id=\"1\">\(cube())</object>" + levels.joined(), #"<item objectid="12"/>"#))
        }
    }
}

import Foundation
import Testing

struct FilePiecesTests {
    private let folder: URL
    private let piece = FilePieces.size

    init() throws {
        folder = FileManager.default.temporaryDirectory.appending(path: "file-pieces-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    private func orders(_ size: Int) throws -> (URL, Data) {
        let line = Data("ORD-2026-104857,Julie Martin,damaged_on_delivery\n".utf8)
        var data = Data()
        while data.count < size { data.append(line) }
        data = data.prefix(size)
        let url = folder.appending(path: "commandes.csv")
        try data.write(to: url)
        return (url, data)
    }

    @Test @MainActor func aLargeFileGoesAndComesBackInPieces() async throws {
        let (url, data) = try orders(20_000_000)
        var offsets: [Int] = [], sent: [Int] = [], received = Data()
        let last = try await FilePieces.send(url, progress: { sent.append($0) }) { @MainActor bytes, offset, size in
            #expect(size == data.count)
            offsets.append(offset)
            received.append(bytes)
            return received.count
        }
        #expect(last == data.count)
        #expect(offsets == [0, piece, 2 * piece])
        #expect(sent == [piece, 2 * piece, data.count])
        #expect(received == data)

        var got: [Int] = []
        let copy = folder.appending(path: "copie.csv")
        try await FilePieces.receive(data.count, to: copy, progress: { got.append($0) }) { data.subdata(in: $0) }
        #expect(got == sent)
        #expect(try Data(contentsOf: copy) == data)
    }

    @Test @MainActor func aLostConnectionOnlyCostsThePieceUnderWay() async throws {
        let (url, data) = try orders(piece + 1200)
        var offsets: [Int] = []
        try await FilePieces.send(url, progress: { _ in }) { @MainActor _, offset, _ in
            offsets.append(offset)
            if offsets.count == 2 { throw NuoError.offline }
        }
        #expect(offsets == [0, piece, piece])

        var asked: [Range<Int>] = []
        let copy = folder.appending(path: "copie.csv")
        try await FilePieces.receive(data.count, to: copy, progress: { _ in }) { @MainActor range in
            asked.append(range)
            if asked.count == 2 { throw NuoError.server(status: 502, message: "") }
            return data.subdata(in: range)
        }
        #expect(asked == [0 ..< piece, piece ..< data.count, piece ..< data.count])
        #expect(try Data(contentsOf: copy) == data)
    }

    @Test @MainActor func aGatewayThatCannotBeReachedIsSaidAtOnce() async throws {
        let (url, _) = try orders(1200)
        var tries = 0
        await #expect(throws: NuoError.offline) {
            try await FilePieces.send(url, progress: { _ in }) { @MainActor _, _, _ in
                tries += 1
                throw NuoError.offline
            }
        }
        #expect(tries == 1)
    }

    @Test @MainActor func aRefusalStopsThere() async throws {
        let (url, _) = try orders(3 * piece)
        let full = NuoError.server(status: 507, message: "not enough room left on the gateway's disk")
        var tries = 0
        await #expect(throws: full) {
            try await FilePieces.send(url, progress: { _ in }) { @MainActor _, offset, _ in
                tries += 1
                if offset > 0 { throw full }
            }
        }
        #expect(tries == 2)
    }

    @Test @MainActor func anEmptyFileIsLeftToTheGatewayToRefuse() async throws {
        let (url, _) = try orders(0)
        var sizes: [Int] = []
        try await FilePieces.send(url, progress: { _ in }) { @MainActor bytes, _, _ in sizes.append(bytes.count) }
        #expect(sizes == [0])
    }

    @Test @MainActor func aDownloadThatFailsLeavesNoFile() async throws {
        let copy = folder.appending(path: "devis.pdf")
        await #expect(throws: NuoError.notFound) {
            try await FilePieces.receive(2 * piece, to: copy, progress: { _ in }) { @MainActor range in
                if range.lowerBound > 0 { throw NuoError.notFound }
                return Data(count: range.count)
            }
        }
        await #expect(throws: NuoError.self) { try await FilePieces.receive(1200, to: copy, progress: { _ in }) { _ in Data(count: 900) } }
        #expect(!FileManager.default.fileExists(atPath: copy.path(percentEncoded: false)))
    }
}

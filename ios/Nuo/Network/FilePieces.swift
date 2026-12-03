import Foundation

/// The bytes sent or received so far.
typealias FileProgress = @MainActor @Sendable (Int) -> Void

/// A file of up to 1 GB goes in pieces, one at a time in memory. Taking the same piece twice does no harm on either side.
enum FilePieces {
    static let size = 8 * 1024 * 1024
    private static let waits: [Duration] = [.seconds(1), .seconds(2), .seconds(5), .seconds(10), .seconds(20), .seconds(30)]

    /// Returns the answer to the last piece. An empty file is one empty piece.
    static func send<Reply: Sendable>(_ file: URL, progress: FileProgress, piece: @Sendable (_ bytes: Data, _ offset: Int, _ size: Int) async throws -> Reply) async throws -> Reply {
        let handle = try FileHandle(forReadingFrom: file)
        defer { try? handle.close() }
        let size = Int(try handle.seekToEnd())
        var offset = 0
        while true {
            try handle.seek(toOffset: UInt64(offset))
            let bytes = try handle.read(upToCount: min(Self.size, size - offset)) ?? Data()
            // Cut short while it was sent.
            guard !bytes.isEmpty || size == 0 else { throw CocoaError(.fileReadCorruptFile) }
            let reply = try await patiently(offset > 0) { try await piece(bytes, offset, size) }
            offset += bytes.count
            await progress(offset)
            if offset >= size { return reply }
        }
    }

    /// Writes the file at `to`, where nothing is yet, and leaves nothing there when it fails.
    static func receive(_ size: Int, to: URL, progress: FileProgress, piece: @Sendable (Range<Int>) async throws -> Data) async throws {
        try Data().write(to: to, options: .withoutOverwriting)
        do {
            let handle = try FileHandle(forWritingTo: to)
            defer { try? handle.close() }
            var offset = 0
            while offset < size {
                let range = offset ..< min(offset + Self.size, size)
                let bytes = try await patiently(offset > 0) { try await piece(range) }
                guard bytes.count == range.count else { throw NuoError.transport(String(localized: "Invalid response")) }
                try handle.write(contentsOf: bytes)
                offset = range.upperBound
                await progress(offset)
            }
        } catch {
            try? FileManager.default.removeItem(at: to)
            throw error
        }
    }

    /// Once a transfer has begun, it waits out a change of network, the app being away or a restart of the gateway.
    private static func patiently<T>(_ begun: Bool, _ work: () async throws -> T) async throws -> T {
        for wait in begun ? waits : [] {
            do {
                return try await work()
            } catch NuoError.offline {
                try await Task.sleep(for: wait)
            } catch let NuoError.server(status, _) where (502 ... 504).contains(status) {
                try await Task.sleep(for: wait)
            }
        }
        return try await work()
    }
}

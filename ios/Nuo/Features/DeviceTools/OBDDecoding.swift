import Foundation

/// A value of mode 01 that the `obd_read` tool knows how to turn into a figure (SAE J1979). `key` names the figure and
/// its unit, the way the bot reads it.
struct OBDPID: Sendable, Equatable {
    let pid: UInt8
    let key: String
    /// Bytes the formula reads (A, B, C, D).
    let bytes: Int
    let formula: Formula

    enum Formula: Sendable, Equatable {
        /// A × scale + offset
        case a(scale: Double, offset: Double)
        /// (256A + B) × scale + offset
        case ab(scale: Double, offset: Double)
        /// (A − 128) × 100 / 128: a fuel trim, in %
        case trim
        /// (A << 24 | B << 16 | C << 8 | D) × scale
        case abcd(scale: Double)
    }

    var command: String { String(format: "01%02X", Int(pid)) }

    func value(_ data: [UInt8]) -> Double? {
        guard data.count >= bytes else { return nil }
        let a = Double(data[0])
        let raw: Double = switch formula {
        case let .a(scale, offset): a * scale + offset
        case let .ab(scale, offset): (a * 256 + Double(data[1])) * scale + offset
        case .trim: (a - 128) * 100 / 128
        case let .abcd(scale): (a * 16_777_216 + Double(data[1]) * 65536 + Double(data[2]) * 256 + Double(data[3])) * scale
        }
        return (raw * 100).rounded() / 100
    }

    /// What a car usually answers, engine and fuel first. A Peugeot answers most of the first ones.
    static let all: [OBDPID] = [
        OBDPID(pid: 0x0C, key: "rpm", bytes: 2, formula: .ab(scale: 0.25, offset: 0)),
        OBDPID(pid: 0x0D, key: "speed_kmh", bytes: 1, formula: .a(scale: 1, offset: 0)),
        OBDPID(pid: 0x05, key: "coolant_temp_c", bytes: 1, formula: .a(scale: 1, offset: -40)),
        OBDPID(pid: 0x5C, key: "oil_temp_c", bytes: 1, formula: .a(scale: 1, offset: -40)),
        OBDPID(pid: 0x0F, key: "intake_temp_c", bytes: 1, formula: .a(scale: 1, offset: -40)),
        OBDPID(pid: 0x46, key: "ambient_temp_c", bytes: 1, formula: .a(scale: 1, offset: -40)),
        OBDPID(pid: 0x04, key: "engine_load_pct", bytes: 1, formula: .a(scale: 100.0 / 255, offset: 0)),
        OBDPID(pid: 0x43, key: "absolute_load_pct", bytes: 2, formula: .ab(scale: 100.0 / 255, offset: 0)),
        OBDPID(pid: 0x11, key: "throttle_pct", bytes: 1, formula: .a(scale: 100.0 / 255, offset: 0)),
        OBDPID(pid: 0x49, key: "accelerator_pedal_pct", bytes: 1, formula: .a(scale: 100.0 / 255, offset: 0)),
        OBDPID(pid: 0x0B, key: "intake_pressure_kpa", bytes: 1, formula: .a(scale: 1, offset: 0)),
        OBDPID(pid: 0x33, key: "barometric_pressure_kpa", bytes: 1, formula: .a(scale: 1, offset: 0)),
        OBDPID(pid: 0x10, key: "maf_g_s", bytes: 2, formula: .ab(scale: 0.01, offset: 0)),
        OBDPID(pid: 0x0E, key: "timing_advance_deg", bytes: 1, formula: .a(scale: 0.5, offset: -64)),
        OBDPID(pid: 0x06, key: "short_fuel_trim_pct", bytes: 1, formula: .trim),
        OBDPID(pid: 0x07, key: "long_fuel_trim_pct", bytes: 1, formula: .trim),
        OBDPID(pid: 0x0A, key: "fuel_pressure_kpa", bytes: 1, formula: .a(scale: 3, offset: 0)),
        OBDPID(pid: 0x23, key: "fuel_rail_pressure_kpa", bytes: 2, formula: .ab(scale: 10, offset: 0)),
        OBDPID(pid: 0x2F, key: "fuel_level_pct", bytes: 1, formula: .a(scale: 100.0 / 255, offset: 0)),
        OBDPID(pid: 0x5E, key: "fuel_rate_l_h", bytes: 2, formula: .ab(scale: 0.05, offset: 0)),
        OBDPID(pid: 0x44, key: "commanded_lambda", bytes: 2, formula: .ab(scale: 2.0 / 65536, offset: 0)),
        OBDPID(pid: 0x2C, key: "commanded_egr_pct", bytes: 1, formula: .a(scale: 100.0 / 255, offset: 0)),
        OBDPID(pid: 0x3C, key: "catalyst_temp_c", bytes: 2, formula: .ab(scale: 0.1, offset: -40)),
        OBDPID(pid: 0x42, key: "module_voltage_v", bytes: 2, formula: .ab(scale: 0.001, offset: 0)),
        OBDPID(pid: 0x1F, key: "run_time_s", bytes: 2, formula: .ab(scale: 1, offset: 0)),
        OBDPID(pid: 0x21, key: "distance_with_mil_km", bytes: 2, formula: .ab(scale: 1, offset: 0)),
        OBDPID(pid: 0x4D, key: "time_with_mil_min", bytes: 2, formula: .ab(scale: 1, offset: 0)),
        OBDPID(pid: 0x31, key: "distance_since_clear_km", bytes: 2, formula: .ab(scale: 1, offset: 0)),
        OBDPID(pid: 0x4E, key: "time_since_clear_min", bytes: 2, formula: .ab(scale: 1, offset: 0)),
        OBDPID(pid: 0x30, key: "warmups_since_clear", bytes: 1, formula: .a(scale: 1, offset: 0)),
        OBDPID(pid: 0xA6, key: "odometer_km", bytes: 4, formula: .abcd(scale: 0.1)),
    ]

    /// The PIDs a bot names, by key or by hex code ("0C", "010C"); unknown names come back apart.
    static func named(_ names: [String]) -> (found: [OBDPID], unknown: [String]) {
        var found: [OBDPID] = []
        var unknown: [String] = []
        for name in names {
            let n = name.trimmingCharacters(in: .whitespaces).lowercased()
            var hex = n.hasPrefix("0x") ? String(n.dropFirst(2)) : n
            if hex.count == 4, hex.hasPrefix("01") { hex = String(hex.dropFirst(2)) }
            let match = all.first { $0.key == n } ?? UInt8(hex, radix: 16).flatMap { code in all.first { $0.pid == code } }
            if let match { if !found.contains(match) { found.append(match) } } else { unknown.append(name) }
        }
        return (found, unknown)
    }
}

/// What an ELM327 adapter answers, read back (docs/car-obd.md). Pure: the Bluetooth side is in CarOBDTools.
enum ELMResponse {
    /// The adapter's text up to its prompt, cut in frames: one array of bytes per line, an ISO-TP answer of several
    /// frames ("014", "0:490201…", "1:…") joined back into one.
    static func frames(_ text: String) -> [[UInt8]] {
        let lines = text.replacingOccurrences(of: ">", with: "")
            .split(whereSeparator: { $0 == "\r" || $0 == "\n" })
            .map { $0.replacingOccurrences(of: " ", with: "").uppercased() }
            .filter { !$0.isEmpty && !$0.hasPrefix("SEARCHING") && !$0.hasPrefix("BUSINIT") }
        var frames: [[UInt8]] = []
        var joined: [UInt8]?
        var expected: Int?
        func flush() {
            guard let bytes = joined else { return }
            frames.append(expected.map { Array(bytes.prefix($0)) } ?? bytes)
            joined = nil
            expected = nil
        }
        for line in lines {
            if let colon = line.firstIndex(of: ":") {
                guard let body = bytes(line[line.index(after: colon)...]) else { continue }
                if line[..<colon] == "0" || joined == nil {
                    let length = expected
                    flush()
                    expected = length
                    joined = body
                } else {
                    joined?.append(contentsOf: body)
                }
                continue
            }
            flush()
            // The byte count of an answer in several frames: an odd number of hex digits, never a frame.
            if line.count <= 3, line.count % 2 == 1, let n = Int(line, radix: 16) {
                expected = n
                continue
            }
            if let b = bytes(Substring(line)) { frames.append(b) }
        }
        flush()
        return frames
    }

    private static func bytes(_ hex: Substring) -> [UInt8]? {
        guard !hex.isEmpty, hex.count % 2 == 0 else { return nil }
        var out: [UInt8] = []
        out.reserveCapacity(hex.count / 2)
        var i = hex.startIndex
        while i < hex.endIndex {
            let j = hex.index(i, offsetBy: 2)
            guard let b = UInt8(hex[i..<j], radix: 16) else { return nil }
            out.append(b)
            i = j
        }
        return out
    }

    /// The data bytes of a mode 01 (or 09…) answer for `pid`, from the first module that gave it.
    static func data(_ text: String, mode: UInt8 = 0x01, pid: UInt8) -> [UInt8]? {
        frames(text).first { $0.count >= 2 && $0[0] == mode &+ 0x40 && $0[1] == pid }.map { Array($0.dropFirst(2)) }
    }

    /// The PIDs a "supported PIDs" answer (0100, 0120…) declares: bit 7 of the first byte is base + 1.
    static func supported(_ data: [UInt8], base: UInt8) -> [UInt8] {
        var out: [UInt8] = []
        for (i, byte) in data.prefix(4).enumerated() {
            for bit in 0..<8 where byte & (0x80 >> UInt8(bit)) != 0 {
                out.append(base &+ UInt8(i * 8 + bit + 1))
            }
        }
        return out
    }

    /// The trouble codes of a mode 03, 07 or 0A answer. On CAN each module's answer starts with its number of codes;
    /// on older buses every line holds three codes, padded with 0000.
    static func troubleCodes(_ text: String, mode: UInt8, can: Bool) -> [String] {
        var codes: [String] = []
        for frame in frames(text) where frame.first == mode &+ 0x40 {
            var body = Array(frame.dropFirst())
            if can, let count = body.first {
                body = Array(body.dropFirst().prefix(Int(count) * 2))
            }
            var i = 0
            while i + 1 < body.count {
                if let code = troubleCode(body[i], body[i + 1]), !codes.contains(code) { codes.append(code) }
                i += 2
            }
        }
        return codes
    }

    /// Two bytes as a code: P0301, C1234, B…, U…; 0000 is padding.
    static func troubleCode(_ a: UInt8, _ b: UInt8) -> String? {
        guard a != 0 || b != 0 else { return nil }
        let system = ["P", "C", "B", "U"][Int(a >> 6)]
        return system + String((a >> 4) & 0x03) + String(format: "%X%02X", Int(a & 0x0F), Int(b))
    }

    /// The VIN of a 0902 answer: 17 characters, from one CAN answer or from five lines of an older bus.
    static func vin(_ text: String) -> String? {
        var chars: [UInt8] = []
        for frame in frames(text) where frame.count > 3 && frame[0] == 0x49 && frame[1] == 0x02 {
            chars += frame.dropFirst(3).filter { (0x30...0x5A).contains($0) }
        }
        guard chars.count >= 17 else { return nil }
        return String(decoding: chars.suffix(17), as: UTF8.self)
    }

    /// 0101: the check engine light, and how many codes the car keeps.
    static func monitorStatus(_ data: [UInt8]) -> (milOn: Bool, codes: Int)? {
        guard let a = data.first else { return nil }
        return (a & 0x80 != 0, Int(a & 0x7F))
    }

    /// The battery voltage the adapter measures on its pin 16 (ATRV): "12.6V".
    static func voltage(_ text: String) -> Double? {
        let digits = text.uppercased().replacingOccurrences(of: ">", with: "")
            .components(separatedBy: CharacterSet(charactersIn: "0123456789.").inverted)
            .first { !$0.isEmpty && $0 != "." }
        return digits.flatMap(Double.init)
    }

    /// ATDPN: "A6" (found by itself) or "6". 6 to 9 are CAN, A to C the user's own CAN settings.
    static func isCAN(protocolNumber text: String) -> Bool {
        let n = text.uppercased().replacingOccurrences(of: ">", with: "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard let last = n.last else { return false }
        return "6789ABC".contains(last)
    }

    /// The adapter's text says nothing about the car: "NO DATA" means this module does not have it.
    static func isNoData(_ text: String) -> Bool {
        text.uppercased().replacingOccurrences(of: " ", with: "").contains("NODATA")
    }

    /// An answer that stops the reading, in the French the bot passes on; nil when the car answered, or had nothing.
    static func failure(_ text: String) -> String? {
        let t = text.uppercased().replacingOccurrences(of: " ", with: "")
        if t.contains("UNABLETOCONNECT") || t.contains("BUSINIT:...ERROR") || t.contains("BUSINIT:ERROR") {
            return "Le boîtier OBD ne parle pas à la voiture : le contact doit être mis (ou le moteur tourner), et le boîtier bien enfoncé dans la prise OBD."
        }
        if t.contains("CANERROR") || t.contains("BUSERROR") || t.contains("BUSBUSY") || t.contains("FBERROR") || t.contains("DATAERROR") {
            return "La voiture a répondu de façon illisible (erreur du bus CAN) : coupe et remets le contact, puis réessaie."
        }
        if t.contains("LVRESET") || t.contains("LOWPOWER") {
            return "Le boîtier OBD a redémarré faute de tension : la batterie de la voiture est peut-être faible."
        }
        if t.contains("BUFFERFULL") {
            return "Le boîtier OBD a saturé : réessaie avec moins de valeurs à la fois."
        }
        let lines = t.replacingOccurrences(of: ">", with: "").split(whereSeparator: { $0 == "\r" || $0 == "\n" })
        if lines.contains(where: { $0 == "?" }) {
            return "Le boîtier OBD ne connaît pas cette commande : c'est sans doute un clone ELM327 limité."
        }
        return nil
    }
}

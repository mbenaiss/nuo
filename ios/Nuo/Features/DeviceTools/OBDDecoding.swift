import Foundation

/// A value of mode 01 that the `obd_read` tool knows how to turn into a figure (SAE J1979). `key` names the figure and
/// its unit, the way the bot reads it. One PID may hold several figures, at different bytes of its answer.
struct OBDPID: Sendable, Equatable {
    let pid: UInt8
    let key: String
    /// Bytes the formula reads (A, B, C, D), from byte `at` of the data.
    let bytes: Int
    let formula: Formula
    var at = 0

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
        guard data.count >= at + bytes else { return nil }
        let d = Array(data[at...])
        let a = Double(d[0])
        let raw: Double = switch formula {
        case let .a(scale, offset): a * scale + offset
        case let .ab(scale, offset): (a * 256 + Double(d[1])) * scale + offset
        case .trim: (a - 128) * 100 / 128
        case let .abcd(scale): (a * 16_777_216 + Double(d[1]) * 65536 + Double(d[2]) * 256 + Double(d[3])) * scale
        }
        return (raw * 100).rounded() / 100
    }

    private static func one(_ pid: UInt8, _ key: String, scale: Double = 1, offset: Double = 0, at: Int = 0) -> OBDPID {
        OBDPID(pid: pid, key: key, bytes: 1, formula: .a(scale: scale, offset: offset), at: at)
    }

    private static func two(_ pid: UInt8, _ key: String, scale: Double = 1, offset: Double = 0, at: Int = 0) -> OBDPID {
        OBDPID(pid: pid, key: key, bytes: 2, formula: .ab(scale: scale, offset: offset), at: at)
    }

    private static let percent = 100.0 / 255

    /// Every standard figure of mode 01 that a car may give, engine first. A car answers only some: the others are
    /// skipped from its list of supported PIDs.
    static let all: [OBDPID] = {
        var list: [OBDPID] = [
            OBDPID.two(0x0C, "rpm", scale: 0.25),
            OBDPID.one(0x0D, "speed_kmh"),
            OBDPID.one(0x05, "coolant_temp_c", offset: -40),
            OBDPID.one(0x5C, "oil_temp_c", offset: -40),
            OBDPID.one(0x0F, "intake_temp_c", offset: -40),
            OBDPID.one(0x46, "ambient_temp_c", offset: -40),
            OBDPID.one(0x84, "manifold_surface_temp_c", offset: -40),
            OBDPID.one(0x67, "coolant_temp_sensor1_c", offset: -40, at: 1),
            OBDPID.one(0x68, "intake_temp_sensor1_c", offset: -40, at: 1),
            OBDPID.one(0x77, "charge_air_cooler_temp_c", offset: -40, at: 1),
            OBDPID.one(0x04, "engine_load_pct", scale: OBDPID.percent),
            OBDPID.two(0x43, "absolute_load_pct", scale: OBDPID.percent),
            OBDPID.one(0x61, "driver_demand_torque_pct", offset: -125),
            OBDPID.one(0x62, "actual_torque_pct", offset: -125),
            OBDPID.two(0x63, "reference_torque_nm"),
            OBDPID.one(0x11, "throttle_pct", scale: OBDPID.percent),
            OBDPID.one(0x45, "relative_throttle_pct", scale: OBDPID.percent),
            OBDPID.one(0x47, "throttle_b_pct", scale: OBDPID.percent),
            OBDPID.one(0x4C, "commanded_throttle_pct", scale: OBDPID.percent),
            OBDPID.one(0x49, "accelerator_pedal_d_pct", scale: OBDPID.percent),
            OBDPID.one(0x4A, "accelerator_pedal_e_pct", scale: OBDPID.percent),
            OBDPID.one(0x5A, "relative_pedal_pct", scale: OBDPID.percent),
            OBDPID.one(0x0B, "intake_pressure_kpa"),
            OBDPID.one(0x33, "barometric_pressure_kpa"),
            OBDPID.two(0x70, "boost_commanded_kpa", scale: 0.03125, at: 1),
            OBDPID.two(0x70, "boost_actual_kpa", scale: 0.03125, at: 3),
            OBDPID.two(0x73, "exhaust_pressure_kpa", scale: 0.01, at: 1),
            OBDPID.two(0x10, "maf_g_s", scale: 0.01),
            OBDPID.one(0x0E, "timing_advance_deg", scale: 0.5, offset: -64),
            OBDPID.two(0x5D, "injection_timing_deg", scale: 1.0 / 128, offset: -210),
            OBDPID(pid: 0x06, key: "short_fuel_trim_b1_pct", bytes: 1, formula: .trim),
            OBDPID(pid: 0x07, key: "long_fuel_trim_b1_pct", bytes: 1, formula: .trim),
            OBDPID(pid: 0x08, key: "short_fuel_trim_b2_pct", bytes: 1, formula: .trim),
            OBDPID(pid: 0x09, key: "long_fuel_trim_b2_pct", bytes: 1, formula: .trim),
            OBDPID.one(0x0A, "fuel_pressure_kpa", scale: 3),
            OBDPID.two(0x22, "fuel_rail_pressure_rel_kpa", scale: 0.079),
            OBDPID.two(0x23, "fuel_rail_pressure_kpa", scale: 10),
            OBDPID.two(0x59, "fuel_rail_pressure_abs_kpa", scale: 10),
            OBDPID.one(0x2F, "fuel_level_pct", scale: OBDPID.percent),
            OBDPID.two(0x5E, "fuel_rate_l_h", scale: 0.05),
            OBDPID.two(0xA2, "cylinder_fuel_rate_mg", scale: 1.0 / 32),
            OBDPID.one(0x52, "ethanol_pct", scale: OBDPID.percent),
            OBDPID.one(0x51, "fuel_type"),
            OBDPID.two(0x44, "commanded_lambda", scale: 2.0 / 65536),
            OBDPID.one(0x2C, "commanded_egr_pct", scale: OBDPID.percent),
            OBDPID(pid: 0x2D, key: "egr_error_pct", bytes: 1, formula: .trim),
            OBDPID.one(0x2E, "evap_purge_pct", scale: OBDPID.percent),
            OBDPID.two(0x3C, "catalyst_temp_b1s1_c", scale: 0.1, offset: -40),
            OBDPID.two(0x3D, "catalyst_temp_b2s1_c", scale: 0.1, offset: -40),
            OBDPID.two(0x3E, "catalyst_temp_b1s2_c", scale: 0.1, offset: -40),
            OBDPID.two(0x3F, "catalyst_temp_b2s2_c", scale: 0.1, offset: -40),
            OBDPID.two(0x78, "exhaust_gas_temp_b1s1_c", scale: 0.1, offset: -40, at: 1),
            OBDPID.two(0x79, "exhaust_gas_temp_b2s1_c", scale: 0.1, offset: -40, at: 1),
            OBDPID.two(0x7A, "dpf_delta_pressure_kpa", scale: 0.01, at: 1),
            OBDPID.two(0x7C, "dpf_inlet_temp_c", scale: 0.1, offset: -40, at: 1),
            OBDPID.two(0x7C, "dpf_outlet_temp_c", scale: 0.1, offset: -40, at: 3),
            OBDPID.two(0x83, "nox_sensor1_ppm", at: 1),
            OBDPID.one(0x85, "adblue_level_pct", scale: OBDPID.percent, at: 5),
            OBDPID.two(0x42, "module_voltage_v", scale: 0.001),
            OBDPID.one(0x5B, "hybrid_battery_pct", scale: OBDPID.percent),
            OBDPID.two(0x1F, "run_time_s"),
            OBDPID(pid: 0x7F, key: "total_run_time_s", bytes: 4, formula: .abcd(scale: 1), at: 1),
            OBDPID.two(0x21, "distance_with_mil_km"),
            OBDPID.two(0x4D, "time_with_mil_min"),
            OBDPID.two(0x31, "distance_since_clear_km"),
            OBDPID.two(0x4E, "time_since_clear_min"),
            OBDPID.one(0x30, "warmups_since_clear"),
            OBDPID(pid: 0xA6, key: "odometer_km", bytes: 4, formula: .abcd(scale: 0.1)),
        ]
        // Oxygen sensors: narrow band (voltage and trim), then wide band (lambda and voltage, or lambda and current).
        for n in 0..<8 {
            let s = n + 1
            list.append(OBDPID.one(UInt8(0x14 + n), "o2_s\(s)_v", scale: 0.005))
            list.append(OBDPID(pid: UInt8(0x14 + n), key: "o2_s\(s)_trim_pct", bytes: 1, formula: .trim, at: 1))
            list.append(OBDPID.two(UInt8(0x24 + n), "o2_s\(s)_lambda", scale: 2.0 / 65536))
            list.append(OBDPID.two(UInt8(0x24 + n), "o2_s\(s)_wide_v", scale: 8.0 / 65536, at: 2))
            list.append(OBDPID.two(UInt8(0x34 + n), "o2_s\(s)_current_lambda", scale: 2.0 / 65536))
            list.append(OBDPID.two(UInt8(0x34 + n), "o2_s\(s)_current_ma", scale: 1.0 / 256, offset: -128, at: 2))
        }
        return list
    }()

    /// The PIDs of `list` grouped by their request, in order: one request per PID, however many figures it holds.
    static func requests(_ list: [OBDPID]) -> [(pid: UInt8, figures: [OBDPID])] {
        var out: [(pid: UInt8, figures: [OBDPID])] = []
        for p in list {
            if let i = out.firstIndex(where: { $0.pid == p.pid }) { out[i].figures.append(p) } else { out.append((p.pid, [p])) }
        }
        return out
    }

    /// The PIDs a bot names, by key or by hex code ("0C", "010C"); unknown names come back apart.
    static func named(_ names: [String]) -> (found: [OBDPID], unknown: [String]) {
        var found: [OBDPID] = []
        var unknown: [String] = []
        for name in names {
            let n = name.trimmingCharacters(in: .whitespaces).lowercased()
            var hex = n.hasPrefix("0x") ? String(n.dropFirst(2)) : n
            if hex.count == 4, hex.hasPrefix("01") { hex = String(hex.dropFirst(2)) }
            let matches = all.first { $0.key == n }.map { [$0] } ?? UInt8(hex, radix: 16).map { code in all.filter { $0.pid == code } } ?? []
            if matches.isEmpty { unknown.append(name) }
            for match in matches where !found.contains(match) { found.append(match) }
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

/// A computer of the car other than the engine's standard OBD side, reached by its own diagnostic CAN ids on a PSA
/// car (Peugeot, Citroën, DS, Opel since 2017): the ids are those of ludwig-v/arduino-psa-diag's ECU list. Only its
/// fault codes are read (UDS 19 02 09, or KWP 17 FF 00 on older units): nothing is ever written to it.
struct CarModule: Sendable, Equatable {
    let name: String
    /// What the iPhone sends to (ATSH) and what the module answers from (ATCRA).
    let request: String
    let response: String

    static let psa: [CarModule] = [
        CarModule(name: "Moteur", request: "6A8", response: "688"),
        CarModule(name: "BSI", request: "752", response: "652"),
        CarModule(name: "ABS / ESP", request: "6AD", response: "68D"),
        CarModule(name: "Airbag", request: "744", response: "644"),
        CarModule(name: "Boîte de vitesses", request: "6A9", response: "689"),
        CarModule(name: "Combiné", request: "75F", response: "65F"),
        CarModule(name: "Direction", request: "6B5", response: "695"),
        CarModule(name: "AdBlue (SCR)", request: "6A1", response: "681"),
        CarModule(name: "Additif FAP", request: "6C1", response: "601"),
        CarModule(name: "Télématique", request: "764", response: "664"),
    ]
}

/// One fault code of a module: the code, its failure type byte, and whether the fault is there right now.
struct ModuleFault: Sendable, Equatable {
    let code: String
    let current: Bool?
}

enum ModuleFaults {
    /// UDS 59 02 <mask> then 4 bytes per code: the code on 2 bytes, the failure type, the status (bit 0: failing now).
    static func uds(_ text: String) -> [ModuleFault]? {
        guard let frame = ELMResponse.frames(text).first(where: { $0.count >= 3 && $0[0] == 0x59 && $0[1] == 0x02 }) else { return nil }
        var faults: [ModuleFault] = []
        var i = 3
        while i + 3 < frame.count {
            if let code = ELMResponse.troubleCode(frame[i], frame[i + 1]) {
                let fault = ModuleFault(code: code + String(format: "-%02X", Int(frame[i + 2])), current: frame[i + 3] & 0x01 != 0)
                if !faults.contains(fault) { faults.append(fault) }
            }
            i += 4
        }
        return faults
    }

    /// KWP 57 <count> then 3 bytes per code: the code on 2 bytes and its status.
    static func kwp(_ text: String) -> [ModuleFault]? {
        guard let frame = ELMResponse.frames(text).first(where: { $0.count >= 2 && $0[0] == 0x57 }) else { return nil }
        var faults: [ModuleFault] = []
        var i = 2
        while i + 2 < frame.count, faults.count < Int(frame[1]) {
            if let code = ELMResponse.troubleCode(frame[i], frame[i + 1]) { faults.append(ModuleFault(code: code, current: nil)) }
            i += 3
        }
        return faults
    }
}

/// 0101 bytes B to D: which of the car's self-tests (readiness monitors) are done since the codes were last cleared.
/// A test "incomplete" after a clear or a battery change is normal; a car fails the roadworthiness test with too many.
enum Readiness {
    static func monitors(_ data: [UInt8]) -> [String: String] {
        guard data.count >= 4 else { return [:] }
        let b = data[1], c = data[2], d = data[3]
        var out: [String: String] = [:]
        func put(_ name: String, available: Bool, incomplete: Bool) {
            if available { out[name] = incomplete ? "incomplete" : "complete" }
        }
        put("misfire", available: b & 0x01 != 0, incomplete: b & 0x10 != 0)
        put("fuel_system", available: b & 0x02 != 0, incomplete: b & 0x20 != 0)
        put("components", available: b & 0x04 != 0, incomplete: b & 0x40 != 0)
        let diesel = b & 0x08 != 0
        let names = diesel
            ? ["nmhc_catalyst", "nox_scr", "", "boost_pressure", "", "exhaust_gas_sensor", "pm_filter", "egr_vvt"]
            : ["catalyst", "heated_catalyst", "evap_system", "secondary_air", "ac_refrigerant", "oxygen_sensor", "oxygen_sensor_heater", "egr_vvt"]
        for (bit, name) in names.enumerated() where !name.isEmpty {
            let mask = UInt8(1) << UInt8(bit)
            put(name, available: c & mask != 0, incomplete: d & mask != 0)
        }
        return out
    }

    static func ignition(_ data: [UInt8]) -> String? {
        guard data.count >= 2 else { return nil }
        return data[1] & 0x08 != 0 ? "diesel" : "petrol"
    }
}

/// Mode 06 on CAN: the results of the car's own tests (catalyst, oxygen sensors, misfires, particle filter…), each
/// with its limits. Values are in the test's own units: what counts is whether they stay between the limits.
enum OnBoardTests {
    struct Result: Sendable, Equatable {
        let monitor: UInt8
        let test: UInt8
        let unit: UInt8
        let value: Int
        let min: Int
        let max: Int
        var passed: Bool { value >= min && value <= max }
    }

    static func results(_ text: String) -> [Result] {
        var out: [Result] = []
        for frame in ELMResponse.frames(text) where frame.first == 0x46 {
            let body = Array(frame.dropFirst())
            var i = 0
            while i + 8 < body.count {
                let unit = body[i + 2]
                // Unit ids 0x80 and up are signed.
                let word = { (hi: UInt8, lo: UInt8) -> Int in
                    let raw = Int(hi) << 8 | Int(lo)
                    return unit >= 0x80 && raw >= 0x8000 ? raw - 0x10000 : raw
                }
                let result = Result(monitor: body[i], test: body[i + 1], unit: unit, value: word(body[i + 3], body[i + 4]), min: word(body[i + 5], body[i + 6]), max: word(body[i + 7], body[i + 8]))
                if result.test != 0, !out.contains(result) { out.append(result) }
                i += 9
            }
        }
        return out
    }

    /// The monitor's name (SAE J1979 OBDMID).
    static func name(_ monitor: UInt8) -> String {
        switch monitor {
        case 0x01...0x08: "Oxygen sensor \(sensor(monitor - 0x01))"
        case 0x21, 0x22, 0x23, 0x24: "Catalyst bank \(monitor - 0x20)"
        case 0x31...0x34: "EGR / VVT \(monitor - 0x30)"
        case 0x35...0x38: "VVT bank \(monitor - 0x34)"
        case 0x39: "EVAP 0.150\""
        case 0x3A: "EVAP 0.090\""
        case 0x3B: "EVAP 0.040\""
        case 0x3C: "EVAP 0.020\""
        case 0x3D: "Purge flow"
        case 0x41...0x48: "Oxygen sensor heater \(sensor(monitor - 0x41))"
        case 0x61...0x64: "Heated catalyst bank \(monitor - 0x60)"
        case 0x71...0x74: "Secondary air \(monitor - 0x70)"
        case 0x81...0x84: "Fuel system bank \(monitor - 0x80)"
        case 0x85...0x88: "Boost pressure bank \(monitor - 0x84)"
        case 0x90, 0x91: "NOx adsorber bank \(monitor - 0x8F)"
        case 0x98, 0x99: "NOx catalyst bank \(monitor - 0x97)"
        case 0xA1: "Misfire, general"
        case 0xA2...0xAD: "Misfire, cylinder \(monitor - 0xA1)"
        case 0xB0, 0xB1: "Particulate filter bank \(monitor - 0xAF)"
        default: String(format: "Monitor %02X", Int(monitor))
        }
    }

    private static func sensor(_ index: UInt8) -> String { "B\(index / 4 + 1)S\(index % 4 + 1)" }
}

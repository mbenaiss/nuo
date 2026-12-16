#if os(iOS)
@preconcurrency import CoreBluetooth
import UIKit

/// The car, through an OBD adapter plugged into its socket and reached over Bluetooth LE (docs/car-obd.md): an
/// OBDLink CX first, any ELM327 Bluetooth LE clone too.
///
/// - The `obd_*` tools ask the car live, while the iPhone is in it.
/// - Once an adapter is known, the iPhone keeps a connection request to it: iOS connects by itself as soon as the
///   iPhone is in the car with the adapter awake, Nuo closed included, and Nuo takes a reading (codes, check engine
///   light, battery, temperatures, fuel, mileage). Readings wait on the iPhone until the gateway can be reached; the
///   bots read them there with `car_history`, the car parked or not.
@MainActor
final class CarOBDTools {
    struct Adapter: Codable, Equatable, Sendable {
        let id: UUID
        let name: String
    }

    /// What the car said when the link opened.
    private struct Car {
        var supported: Set<UInt8> = []
        var isCAN = true
        var protocolName = ""
        var vin: String?

        /// Peugeot, Citroën, DS and Opel since 2017: the ids of CarModule.psa are theirs.
        var isPSA: Bool { vin.map { v in ["VF3", "VF7", "VR3", "VR7", "VR1", "VXK", "VXE"].contains { v.hasPrefix($0) } } ?? false }
    }

    private let device: String
    private let api: @MainActor () -> (any NuoDeviceAPI)?
    private var link: ELMLink?
    private var car: Car?
    private var watching = false
    private var busy = false
    private var lastAutomatic: Date?
    private var flushing = false

    /// A recording stops there: an iPhone woken in the background has about 30 s in all.
    private static let recordingLimit: TimeInterval = 15
    /// One automatic reading per drive, even when the adapter comes and goes at a red light.
    private static let automaticGap: TimeInterval = 20 * 60
    init(device: String, api: @escaping @MainActor () -> (any NuoDeviceAPI)?) {
        self.device = device
        self.api = api
    }

    // MARK: Adapter and permission

    private static let adapterKey = AppIdentity.local(.deviceTools, "obdAdapter")
    private static let queueKey = AppIdentity.local(.deviceTools, "obdReadings")

    static var adapter: Adapter? {
        get { UserDefaults.standard.data(forKey: adapterKey).flatMap { try? JSONDecoder().decode(Adapter.self, from: $0) } }
        set { UserDefaults.standard.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: adapterKey) }
    }

    nonisolated static var isAuthorized: Bool { CBManager.authorization == .allowedAlways }
    nonisolated static var isDenied: Bool { CBManager.authorization == .denied || CBManager.authorization == .restricted }

    /// iOS asks for Bluetooth the first time an app makes a manager.
    static func requestAccess() async {
        await BluetoothAsker().ask()
    }

    /// Réglages › Accès des bots › Oublier: the next reading looks for an adapter again.
    func forget() {
        drop()
        Self.adapter = nil
    }

    /// Turns the automatic readings on or off: on while the family is allowed and an adapter is known. Called at
    /// launch, so that iOS finds the link it restores when it relaunches Nuo for the adapter.
    func watch(_ on: Bool) {
        watching = on && Self.isAuthorized && Self.adapter != nil
        guard watching, let adapter = Self.adapter else {
            if !on { drop() }
            return
        }
        (link ?? makeLink()).begin(known: adapter, canScan: false, device: device, keep: true)
        Task { await flush() }
    }

    private func makeLink() -> ELMLink {
        let link = ELMLink(
            onReady: { [weak self] in Task { @MainActor in await self?.adapterConnected() } },
            onLost: { [weak self] in Task { @MainActor in self?.car = nil } }
        )
        self.link = link
        return link
    }

    // MARK: Tools

    func perform(_ tool: String, _ args: DeviceToolArgs) async throws -> JSONValue {
        guard Self.isAuthorized else {
            throw DeviceToolError("Nuo n'a pas accès au Bluetooth sur \(device) : l'utilisateur l'autorise dans Nuo, Réglages › Accès des bots › Voiture.")
        }
        // The automatic reading may be under way: the bot's request comes right after it.
        let deadline = Date().addingTimeInterval(40)
        while busy {
            guard Date() < deadline else { throw DeviceToolError("Une lecture OBD est déjà en cours sur \(device) : réessaie dans une minute.") }
            try await Task.sleep(for: .milliseconds(300))
        }
        busy = true
        defer { busy = false }
        var retried = false
        while true {
            let link = try await connected()
            do {
                let car = try await started(link)
                let answer: [String: JSONValue]
                switch tool {
                case "obd_read": answer = try await read(link, car, args)
                case "obd_codes": answer = try await codes(link, car)
                case "obd_clear_codes": answer = try await clear(link, car)
                case "obd_modules": answer = try await modules(link, car, only: args.strings("modules"))
                case "obd_tests": answer = try await tests(link, car)
                default: throw DeviceToolError("Outil OBD inconnu : \(tool).")
                }
                if tool != "obd_read" || answer["values"] != nil { record(answer, kind: tool == "obd_clear_codes" ? "cleared" : "asked") }
                return .object(answer)
            } catch is ELMLink.Disconnected {
                car = nil
                // A link kept from earlier may have dropped meanwhile (contact cut, adapter asleep): one more try.
                guard !retried else {
                    throw DeviceToolError("La connexion Bluetooth au boîtier OBD a été coupée : l'iPhone doit rester dans la voiture, contact mis.")
                }
                retried = true
            }
        }
    }

    private func read(_ link: ELMLink, _ car: Car, _ args: DeviceToolArgs) async throws -> [String: JSONValue] {
        var answer = info(car)
        var wanted = OBDPID.all.filter { car.supported.contains($0.pid) }
        if let names = args.strings("pids"), !names.isEmpty {
            let (found, unknown) = OBDPID.named(names)
            guard !found.isEmpty else {
                throw DeviceToolError("Aucune valeur connue parmi « \(names.joined(separator: ", ")) ». Valeurs possibles : \(OBDPID.all.map(\.key).joined(separator: ", ")).")
            }
            wanted = found.filter { car.supported.contains($0.pid) }
            let missing = found.filter { !car.supported.contains($0.pid) }.map(\.key) + unknown
            if !missing.isEmpty { answer["not_available"] = .array(missing.map { .string($0) }) }
        }
        if let volts = try await battery(link) { answer["battery_v"] = .number(volts) }

        let samples = args.int("samples", default: 1, range: 1...30)
        let interval = min(max(args.number("interval_s") ?? 1, 0.5), 10)
        let start = Date()
        var rows: [JSONValue] = []
        for i in 0..<samples {
            if i > 0 {
                let next = start.addingTimeInterval(Double(i) * interval)
                guard next.timeIntervalSince(start) <= Self.recordingLimit else {
                    answer["cut_short"] = .string("Enregistrement arrêté à \(Int(Self.recordingLimit)) s.")
                    break
                }
                let wait = next.timeIntervalSinceNow
                if wait > 0 { try await Task.sleep(for: .seconds(wait)) }
            }
            var row = try await values(link, wanted)
            if samples > 1 { row["t_s"] = .number((Date().timeIntervalSince(start) * 10).rounded() / 10) }
            rows.append(.object(row))
        }
        if samples == 1, let row = rows.first { answer["values"] = row } else { answer["samples"] = .array(rows) }
        return answer
    }

    private func codes(_ link: ELMLink, _ car: Car) async throws -> [String: JSONValue] {
        var answer = info(car)
        if let status = try await status(link) { answer.merge(status) { _, new in new } }
        answer["stored"] = .array(try await troubleCodes(link, car, mode: 0x03).map { .string($0) })
        // Older cars may not know the pending and permanent codes: their absence is no failure.
        answer["pending"] = .array(((try? await troubleCodes(link, car, mode: 0x07)) ?? []).map { .string($0) })
        answer["permanent"] = .array(((try? await troubleCodes(link, car, mode: 0x0A)) ?? []).map { .string($0) })
        let distances = OBDPID.all.filter { [0x21, 0x31].contains($0.pid) && car.supported.contains($0.pid) }
        answer.merge(try await values(link, distances)) { _, new in new }
        if let vin = car.vin { answer["vin"] = .string(vin) }
        if let volts = try await battery(link) { answer["battery_v"] = .number(volts) }
        if let text = try await ask(link, "0101"), let data = ELMResponse.data(text, pid: 0x01) {
            let monitors = Readiness.monitors(data)
            if !monitors.isEmpty { answer["readiness"] = .object(monitors.mapValues { .string($0) }) }
            if let ignition = Readiness.ignition(data) { answer["engine_type"] = .string(ignition) }
        }
        if let frame = try? await freezeFrame(link, car) { answer["freeze_frame"] = .object(frame) }
        return answer
    }

    private func clear(_ link: ELMLink, _ car: Car) async throws -> [String: JSONValue] {
        guard let text = try await ask(link, "04", wait: 8), ELMResponse.frames(text).contains(where: { $0.first == 0x44 }) else {
            throw DeviceToolError("La voiture n'a pas confirmé l'effacement : la plupart demandent le contact mis, moteur arrêté.")
        }
        var answer = info(car)
        answer["cleared"] = .bool(true)
        if let status = try? await status(link) { answer.merge(status) { _, new in new } }
        return answer
    }

    // MARK: Requests

    private func values(_ link: ELMLink, _ pids: [OBDPID]) async throws -> [String: JSONValue] {
        var row: [String: JSONValue] = [:]
        for request in OBDPID.requests(pids) {
            guard let text = try await ask(link, String(format: "01%02X", Int(request.pid))), let data = ELMResponse.data(text, pid: request.pid) else { continue }
            for figure in request.figures {
                if let value = figure.value(data) { row[figure.key] = .number(value) }
            }
        }
        return row
    }

    /// The figures the car kept when it stored the fault code that lit the light (mode 02, frame 0).
    private func freezeFrame(_ link: ELMLink, _ car: Car) async throws -> [String: JSONValue]? {
        guard let text = try await ask(link, "020200"), let data = ELMResponse.data(text, mode: 0x02, pid: 0x02), data.count >= 3,
              let code = ELMResponse.troubleCode(data[1], data[2]) else { return nil }
        var frame: [String: JSONValue] = ["code": .string(code)]
        for request in OBDPID.requests(OBDPID.all.filter { car.supported.contains($0.pid) }) {
            guard let text = try await ask(link, String(format: "02%02X00", Int(request.pid))),
                  let data = ELMResponse.data(text, mode: 0x02, pid: request.pid), data.count > 1 else { continue }
            for figure in request.figures {
                if let value = figure.value(Array(data.dropFirst())) { frame[figure.key] = .number(value) }
            }
        }
        return frame
    }

    /// The fault codes of every computer of a PSA car: BSI, ABS, airbag, gearbox, AdBlue… Read only.
    private func modules(_ link: ELMLink, _ car: Car, only: [String]?) async throws -> [String: JSONValue] {
        guard car.isCAN else { throw DeviceToolError("Cette voiture n'a pas de bus CAN sur sa prise OBD : seuls les codes du moteur se lisent.") }
        guard car.isPSA else {
            throw DeviceToolError("Les adresses des autres calculateurs ne sont connues que pour les Peugeot, Citroën, DS et Opel récentes (VIN \(car.vin ?? "illisible")) : seuls les codes du moteur se lisent.")
        }
        let wanted = only.map { names in CarModule.psa.filter { m in names.contains { m.name.localizedCaseInsensitiveContains($0) || $0.localizedCaseInsensitiveContains(m.name) } } } ?? CarModule.psa
        var list: [JSONValue] = []
        do {
            for module in wanted.isEmpty ? CarModule.psa : wanted {
                _ = try await link.send("ATSH" + module.request, timeout: 2)
                _ = try await link.send("ATCRA" + module.response, timeout: 2)
                var entry: [String: JSONValue] = ["module": .string(module.name)]
                if let found = try await moduleFaults(link) {
                    entry["protocol"] = .string(found.0)
                    entry["codes"] = .array(found.1.map { fault in
                        var o: [String: JSONValue] = ["code": .string(fault.code)]
                        if let current = fault.current { o["current"] = .bool(current) }
                        return .object(o)
                    })
                } else {
                    entry["answered"] = .bool(false)
                }
                list.append(.object(entry))
            }
        } catch {
            try? await restoreHeaders(link)
            throw error
        }
        try await restoreHeaders(link)
        var answer = info(car)
        answer["modules"] = .array(list)
        return answer
    }

    /// Back to the engine's standard requests, to every computer that answers them.
    private func restoreHeaders(_ link: ELMLink) async throws {
        _ = try await link.send("ATCRA", timeout: 2)
        _ = try await link.send("ATSH7DF", timeout: 2)
    }

    /// UDS first (19 02 09: the codes failing now or confirmed), KWP for the older units. Nil: nothing at that address.
    private func moduleFaults(_ link: ELMLink) async throws -> (String, [ModuleFault])? {
        let uds = try await link.send("190209", timeout: 3)
        if let faults = ModuleFaults.uds(uds) { return ("UDS", faults) }
        let refused = ELMResponse.frames(uds).contains { $0.first == 0x7F }
        guard refused else { return nil }
        let kwp = try await link.send("17FF00", timeout: 3)
        if let faults = ModuleFaults.kwp(kwp) { return ("KWP", faults) }
        return ("UDS", [])
    }

    /// Mode 06: the results of the car's own tests, with their limits.
    private func tests(_ link: ELMLink, _ car: Car) async throws -> [String: JSONValue] {
        guard car.isCAN else { throw DeviceToolError("Les résultats des tests embarqués (mode 06) ne se lisent ici que sur un bus CAN.") }
        var monitors: [UInt8] = []
        var base: UInt8 = 0x00
        while let text = try await ask(link, String(format: "06%02X", Int(base))),
              let frame = ELMResponse.frames(text).first(where: { $0.count >= 6 && $0[0] == 0x46 && $0[1] == base }) {
            let found = ELMResponse.supported(Array(frame.dropFirst(2)), base: base)
            monitors += found.filter { $0 % 0x20 != 0 }
            guard found.contains(base &+ 0x20), base < 0xE0 else { break }
            base += 0x20
        }
        var results: [JSONValue] = []
        var failed = 0
        for monitor in monitors {
            guard let text = try await ask(link, String(format: "06%02X", Int(monitor))) else { continue }
            for result in OnBoardTests.results(text) where result.monitor == monitor {
                if !result.passed { failed += 1 }
                results.append(.object([
                    "monitor": .string(OnBoardTests.name(result.monitor)),
                    "test": .string(String(format: "%02X", Int(result.test))),
                    "value": .number(Double(result.value)),
                    "min": .number(Double(result.min)),
                    "max": .number(Double(result.max)),
                    "passed": .bool(result.passed),
                ]))
            }
        }
        var answer = info(car)
        answer["tests"] = .array(results)
        answer["failed"] = .number(Double(failed))
        return answer
    }

    private func status(_ link: ELMLink) async throws -> [String: JSONValue]? {
        guard let text = try await ask(link, "0101"), let data = ELMResponse.data(text, pid: 0x01), let status = ELMResponse.monitorStatus(data) else { return nil }
        return ["check_engine_light": .bool(status.milOn), "codes_count": .number(Double(status.codes))]
    }

    private func troubleCodes(_ link: ELMLink, _ car: Car, mode: UInt8) async throws -> [String] {
        guard let text = try await ask(link, String(format: "%02X", Int(mode)), wait: 6) else { return [] }
        return ELMResponse.troubleCodes(text, mode: mode, can: car.isCAN)
    }

    private func vin(_ link: ELMLink) async throws -> String? {
        guard let text = try? await ask(link, "0902", wait: 6) else { return nil }
        return ELMResponse.vin(text)
    }

    private func battery(_ link: ELMLink) async throws -> Double? {
        ELMResponse.voltage(try await link.send("ATRV", timeout: 2))
    }

    private func info(_ car: Car) -> [String: JSONValue] {
        var info: [String: JSONValue] = ["protocol": .string(car.protocolName)]
        if let adapter = Self.adapter { info["adapter"] = .string(adapter.name) }
        return info
    }

    /// One request; nil when the car has no such data ("NO DATA").
    private func ask(_ link: ELMLink, _ command: String, wait: Double = 5) async throws -> String? {
        let text = try await link.send(command, timeout: wait)
        if let failure = ELMResponse.failure(text) { throw DeviceToolError(failure) }
        return ELMResponse.isNoData(text) ? nil : text
    }

    // MARK: Link

    /// The link to the adapter, found the first time by a scan (Nuo on screen), then by its id.
    private func connected() async throws -> ELMLink {
        let known = Self.adapter
        let link = link ?? makeLink()
        link.begin(known: known, canScan: UIApplication.shared.applicationState == .active, device: device, keep: watching)
        do {
            let found = try await link.ready(timeout: known == nil ? 15 : 12)
            if known != found {
                // The adapter found by the first scan: from now on the iPhone waits for it, for the automatic readings.
                Self.adapter = found
                watch(true)
            }
            return link
        } catch {
            // Without a kept request, nothing should stay pending after a failed attempt.
            if !watching { drop() }
            throw error
        }
    }

    /// The car's protocol and supported values, once per connection.
    private func started(_ link: ELMLink) async throws -> Car {
        if let car { return car }
        let car = try await start(link)
        self.car = car
        return car
    }

    /// Resets the adapter, makes its answers compact, and lets it find the car's protocol by itself.
    private func start(_ link: ELMLink) async throws -> Car {
        _ = try await link.send("ATZ", timeout: 4)
        for command in ["ATE0", "ATL0", "ATS0", "ATH0", "ATAT1", "ATSP0"] {
            _ = try await link.send(command, timeout: 2)
        }
        var car = Car()
        // The first request makes the adapter try each protocol in turn: several seconds.
        var base: UInt8 = 0x00
        var text = try await link.send("0100", timeout: 12)
        while true {
            if let failure = ELMResponse.failure(text) { throw DeviceToolError(failure) }
            guard let data = ELMResponse.data(text, pid: base) else { break }
            let found = ELMResponse.supported(data, base: base)
            car.supported.formUnion(found)
            // The last PID of each range says whether the next range exists.
            guard found.contains(base &+ 0x20), base < 0xC0 else { break }
            base += 0x20
            text = try await link.send(String(format: "01%02X", Int(base)), timeout: 5)
        }
        guard !car.supported.isEmpty else {
            throw DeviceToolError("La voiture ne répond pas au boîtier OBD : mets le contact (ou démarre le moteur), puis réessaie.")
        }
        car.isCAN = ELMResponse.isCAN(protocolNumber: try await link.send("ATDPN", timeout: 2))
        car.protocolName = try await link.send("ATDP", timeout: 2)
            .replacingOccurrences(of: ">", with: "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        car.vin = try await vin(link)
        return car
    }

    private func drop() {
        link?.close()
        link = nil
        car = nil
    }

    // MARK: Automatic readings

    /// iOS connected the adapter: the iPhone is in the car. One reading, in the background if need be.
    private func adapterConnected() async {
        guard watching, !busy, let link else { return }
        if let last = lastAutomatic, Date().timeIntervalSince(last) < Self.automaticGap { return }
        busy = true
        let end = AppAccess.backgroundWindow("nuo.obd")
        defer {
            busy = false
            end()
        }
        lastAutomatic = Date()
        var reading: [String: JSONValue]
        do {
            let car = try await started(link)
            // The whole diagnosis: engine codes and self-tests, every figure, every computer's codes.
            reading = try await codes(link, car)
            reading.merge(try await values(link, OBDPID.all.filter { car.supported.contains($0.pid) })) { old, _ in old }
            if car.isCAN, car.isPSA, let computers = try? await modules(link, car, only: nil) { reading["modules"] = computers["modules"] }
            if car.isCAN, let selfTests = try? await tests(link, car) {
                reading["tests"] = selfTests["tests"]
                reading["tests_failed"] = selfTests["failed"]
            }
        } catch {
            // Contact off: the adapter still gives the battery's resting voltage, worth keeping.
            guard let volts = try? await battery(link) else { return }
            reading = ["battery_v": .number(volts), "ignition": .string("off")]
            if let adapter = Self.adapter { reading["adapter"] = .string(adapter.name) }
        }
        record(reading, kind: "auto")
        await flush()
    }

    /// Every reading goes to the gateway's car history, at once or as soon as it can be reached.
    private func record(_ reading: [String: JSONValue], kind: String) {
        var entry = reading
        entry["id"] = .string(UUID().uuidString)
        entry["at"] = .string(ISO8601DateFormatter().string(from: Date()))
        entry["kind"] = .string(kind)
        var queue = Self.pending
        queue.append(.object(entry))
        Self.pending = Array(queue.suffix(500))
        Task { await flush() }
    }

    private static var pending: [JSONValue] {
        get { UserDefaults.standard.data(forKey: queueKey).flatMap { try? JSONDecoder().decode([JSONValue].self, from: $0) } ?? [] }
        set { UserDefaults.standard.set(newValue.isEmpty ? nil : try? JSONEncoder().encode(newValue), forKey: queueKey) }
    }

    /// Sends the readings that wait; they stay on the iPhone when the gateway cannot be reached (no network in the car
    /// park, iPhone locked) and leave with the next try.
    func flush() async {
        guard !flushing, let api = api() else { return }
        flushing = true
        defer { flushing = false }
        while true {
            let batch = Array(Self.pending.prefix(100))
            guard !batch.isEmpty else { return }
            do {
                try await api.postCarReadings(batch)
            } catch {
                return
            }
            let sent = Set(batch.compactMap(Self.id))
            Self.pending = Self.pending.filter { Self.id($0).map { !sent.contains($0) } ?? false }
        }
    }

    private nonisolated static func id(_ reading: JSONValue) -> String? {
        guard case let .object(o) = reading, case let .string(id)? = o["id"] else { return nil }
        return id
    }
}

/// One Bluetooth LE link to the adapter: find it, connect, and exchange text with its serial characteristics.
/// CoreBluetooth calls back on `queue`, where every property is read and written.
final class ELMLink: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate, @unchecked Sendable {
    struct Disconnected: Error {}

    /// iOS relaunches Nuo for a connection that this manager asked for, Nuo closed included.
    private static let restoreID = "nuo.obd"

    private let queue = DispatchQueue(label: "nuo.obd")
    private let onReady: @Sendable () -> Void
    private let onLost: @Sendable () -> Void
    private var central: CBCentralManager?
    private var peripheral: CBPeripheral?
    private var advertisedName: String?
    private var reader: CBCharacteristic?
    private var writer: CBCharacteristic?
    private var known: CarOBDTools.Adapter?
    private var canScan = false
    private var keep = false
    private var device = ""
    private var connected = false
    private var scanning = false
    private var servicesLeft = 0
    private var buffer = ""
    private var waiting: CheckedContinuation<String, any Error>?
    private var operation = 0
    private var readyWaiters: [Int: CheckedContinuation<CarOBDTools.Adapter, any Error>] = [:]
    private var nextWaiter = 0

    init(onReady: @escaping @Sendable () -> Void, onLost: @escaping @Sendable () -> Void) {
        self.onReady = onReady
        self.onLost = onLost
    }

    /// The serial service of the OBDLink CX and of most ELM327 clones (FFF0: FFF1 notify, FFF2 write), then FFE0,
    /// Vgate and vLinker's 18F0. Any other service with a notify and a write characteristic is tried after them.
    private static var serialServices: [CBUUID] { ["FFF0", "FFE0", "18F0"].map { CBUUID(string: $0) } }

    /// Generic Access and Attribute, Device Information, Battery, and the OBDLink's own FEF5: never the serial link.
    private static var otherServices: [CBUUID] { ["1800", "1801", "180A", "180F", "FEF5"].map { CBUUID(string: $0) } }

    private static let names = ["OBD", "ELM", "VLINK", "V-LINK", "VGATE", "ICAR", "KONNWEI", "VEEPEAK", "LELINK", "CARISTA"]

    static func looksLikeOBD(_ name: String?) -> Bool {
        guard let name = name?.uppercased() else { return false }
        return names.contains { name.contains($0) }
    }

    /// Starts looking for the adapter, or keeps looking: with a known one, a connection request that iOS keeps until
    /// it shows up; without one, a scan, which iOS allows only with Nuo on screen.
    func begin(known: CarOBDTools.Adapter?, canScan: Bool, device: String, keep: Bool) {
        queue.async { [self] in
            self.known = known
            self.canScan = canScan
            self.device = device
            self.keep = self.keep || keep
            guard let central else {
                central = CBCentralManager(delegate: self, queue: queue, options: [
                    CBCentralManagerOptionShowPowerAlertKey: true,
                    CBCentralManagerOptionRestoreIdentifierKey: Self.restoreID,
                ])
                return
            }
            if central.state == .poweredOn, !connected { find(central) }
        }
    }

    /// Waits until the link is up; at once when it already is.
    func ready(timeout: Double) async throws -> CarOBDTools.Adapter {
        try await withCheckedThrowingContinuation { continuation in
            queue.async { [self] in
                if connected, let adapter = adapter() { return continuation.resume(returning: adapter) }
                nextWaiter += 1
                let id = nextWaiter
                readyWaiters[id] = continuation
                queue.asyncAfter(deadline: .now() + timeout) { [self] in
                    guard let waiter = readyWaiters.removeValue(forKey: id) else { return }
                    if scanning, !keep {
                        central?.stopScan()
                        scanning = false
                    }
                    waiter.resume(throwing: notFound())
                }
            }
        }
    }

    /// Sends one command and waits for the adapter's prompt (">").
    func send(_ command: String, timeout: Double) async throws -> String {
        try await withCheckedThrowingContinuation { continuation in
            queue.async { [self] in
                finish(.failure(Disconnected()))
                guard connected, let peripheral, let writer else { return continuation.resume(throwing: Disconnected()) }
                operation += 1
                let op = operation
                waiting = continuation
                buffer = ""
                let type: CBCharacteristicWriteType = writer.properties.contains(.write) ? .withResponse : .withoutResponse
                peripheral.writeValue(Data((command + "\r").utf8), for: writer, type: type)
                queue.asyncAfter(deadline: .now() + timeout) { [self] in
                    guard op == operation, waiting != nil else { return }
                    finish(.failure(DeviceToolError("Le boîtier OBD ne répond plus (« \(command) ») : réessaie, ou débranche-le et rebranche-le.")))
                }
            }
        }
    }

    func close() {
        queue.async { [self] in
            keep = false
            if central?.state == .poweredOn {
                if scanning { central?.stopScan() }
                if let peripheral { central?.cancelPeripheralConnection(peripheral) }
            }
            scanning = false
            connected = false
            finish(.failure(Disconnected()))
            fail(Disconnected())
        }
    }

    private func adapter() -> CarOBDTools.Adapter? {
        guard let peripheral else { return nil }
        return CarOBDTools.Adapter(id: peripheral.identifier, name: peripheral.name ?? advertisedName ?? known?.name ?? "OBD")
    }

    private func notFound() -> DeviceToolError {
        if let known {
            DeviceToolError("Le boîtier OBD « \(known.name) » ne répond pas : l'iPhone doit être dans la voiture, le boîtier branché et le contact mis.")
        } else {
            DeviceToolError("Aucun boîtier OBD Bluetooth trouvé près de l'iPhone : il doit être branché, contact mis, et aucune autre app (Car Scanner, OBDLink…) ne doit y être connectée.")
        }
    }

    private func finish(_ result: Result<String, any Error>) {
        let continuation = waiting
        waiting = nil
        continuation?.resume(with: result)
    }

    /// Every caller waiting for the link learns why it will not come.
    private func fail(_ error: any Error) {
        let waiters = readyWaiters.values
        readyWaiters = [:]
        for waiter in waiters { waiter.resume(throwing: error) }
    }

    // MARK: Central

    func centralManager(_ central: CBCentralManager, willRestoreState dict: [String: Any]) {
        guard let restored = (dict[CBCentralManagerRestoredStatePeripheralsKey] as? [CBPeripheral])?.first else { return }
        peripheral = restored
        restored.delegate = self
        keep = true
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        switch central.state {
        case .poweredOn:
            if !connected { find(central) }
        case .poweredOff:
            connected = false
            fail(DeviceToolError("Le Bluetooth de \(device) est éteint : demande à l'utilisateur de l'allumer."))
        case .unauthorized:
            fail(DeviceToolError("Nuo n'a pas accès au Bluetooth sur \(device) : Réglages de l'iPhone › Nuo › Bluetooth."))
        case .unsupported:
            fail(DeviceToolError("\(device) n'a pas de Bluetooth basse consommation."))
        default:
            break
        }
    }

    private func find(_ central: CBCentralManager) {
        if let peripheral, known == nil || peripheral.identifier == known?.id {
            // Restored by iOS, or asked already: connected, or a request still pending.
            if peripheral.state == .connected { return peripheral.discoverServices(nil) }
            if peripheral.state == .disconnected { central.connect(peripheral, options: nil) }
            return
        }
        if let known, let found = central.retrievePeripherals(withIdentifiers: [known.id]).first {
            advertisedName = known.name
            return connect(found)
        }
        if let found = central.retrieveConnectedPeripherals(withServices: Self.serialServices).first(where: { Self.looksLikeOBD($0.name) }) {
            return connect(found)
        }
        guard canScan else {
            if known == nil {
                fail(DeviceToolError("Aucun boîtier OBD n'est encore connu de \(device) : la première fois, l'utilisateur ouvre Nuo sur l'iPhone dans la voiture, boîtier branché et contact mis, puis tu réessaies."))
            }
            return
        }
        guard !scanning else { return }
        scanning = true
        central.scanForPeripherals(withServices: nil, options: nil)
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral, advertisementData: [String: Any], rssi RSSI: NSNumber) {
        let name = (advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? peripheral.name
        guard scanning, self.peripheral == nil, Self.looksLikeOBD(name) else { return }
        central.stopScan()
        scanning = false
        advertisedName = name
        connect(peripheral)
    }

    private func connect(_ found: CBPeripheral) {
        peripheral = found
        found.delegate = self
        central?.connect(found, options: nil)
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        peripheral.discoverServices(nil)
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: (any Error)?) {
        fail(DeviceToolError("L'iPhone n'a pas pu se connecter au boîtier OBD : \(error?.localizedDescription ?? "raison inconnue")."))
        if keep { central.connect(peripheral, options: nil) }
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: (any Error)?) {
        connected = false
        reader = nil
        writer = nil
        finish(.failure(Disconnected()))
        onLost()
        // The car is off or left: the request waits for the next drive.
        if keep { central.connect(peripheral, options: nil) }
    }

    // MARK: Peripheral

    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: (any Error)?) {
        let services = (peripheral.services ?? []).filter { !Self.otherServices.contains($0.uuid) }
        guard error == nil, !services.isEmpty else { return notSerial() }
        servicesLeft = services.count
        for service in services { peripheral.discoverCharacteristics(nil, for: service) }
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: (any Error)?) {
        servicesLeft -= 1
        guard servicesLeft == 0 else { return }
        guard let (reader, writer) = Self.serialPair(peripheral.services ?? []) else { return notSerial() }
        self.reader = reader
        self.writer = writer
        // Subscribing is also what makes an OBDLink CX ask the user to pair, in its first 5 minutes on power.
        peripheral.setNotifyValue(true, for: reader)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateNotificationStateFor characteristic: CBCharacteristic, error: (any Error)?) {
        guard characteristic === reader else { return }
        guard error == nil, characteristic.isNotifying else { return notSerial() }
        connected = true
        if let adapter = adapter() {
            let waiters = readyWaiters.values
            readyWaiters = [:]
            for waiter in waiters { waiter.resume(returning: adapter) }
        }
        onReady()
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: (any Error)?) {
        guard characteristic === reader, let data = characteristic.value else { return }
        buffer += String(decoding: data, as: UTF8.self)
        guard let prompt = buffer.firstIndex(of: ">") else { return }
        let text = String(buffer[..<prompt])
        buffer = ""
        finish(.success(text))
    }

    private func notSerial() {
        fail(DeviceToolError("Ce boîtier Bluetooth n'offre pas de liaison série : est-ce bien un boîtier OBD Bluetooth LE (OBDLink CX, ELM327 compatible iPhone) ?"))
    }

    /// The characteristic the adapter answers on (notify) and the one it reads commands from (write), in the same
    /// service, the known serial services first.
    private static func serialPair(_ services: [CBService]) -> (CBCharacteristic, CBCharacteristic)? {
        let known = serialServices
        let ordered = services
            .filter { !otherServices.contains($0.uuid) }
            .sorted { (known.firstIndex(of: $0.uuid) ?? known.count) < (known.firstIndex(of: $1.uuid) ?? known.count) }
        for service in ordered {
            let characteristics = service.characteristics ?? []
            guard let reader = characteristics.first(where: { $0.properties.contains(.notify) || $0.properties.contains(.indicate) }) else { continue }
            let writable = characteristics.filter { $0.properties.contains(.write) || $0.properties.contains(.writeWithoutResponse) }
            guard let writer = writable.first(where: { $0 !== reader }) ?? writable.first else { continue }
            return (reader, writer)
        }
        return nil
    }
}

/// Makes a manager only to have iOS ask for Bluetooth, and waits for the user's answer (a minute at most).
private final class BluetoothAsker: NSObject, CBCentralManagerDelegate, @unchecked Sendable {
    private var manager: CBCentralManager?
    private var continuation: CheckedContinuation<Void, Never>?

    func ask() async {
        await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
            DispatchQueue.main.async { [self] in
                self.continuation = continuation
                manager = CBCentralManager(delegate: self, queue: .main)
                DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [self] in done() }
            }
        }
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        guard CBManager.authorization != .notDetermined else { return }
        done()
    }

    private func done() {
        continuation?.resume()
        continuation = nil
        manager = nil
    }
}
#endif

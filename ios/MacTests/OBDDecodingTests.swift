import Foundation
import Testing

struct OBDDecodingTests {
    @Test func liveValuesFollowTheirFormulas() throws {
        let rpm = try #require(OBDPID.named(["rpm"]).found.first)
        let text = "410C1AF8\r\r"
        #expect(rpm.value(try #require(ELMResponse.data(text, pid: 0x0C))) == 1726)
        let coolant = try #require(OBDPID.named(["05"]).found.first)
        #expect(coolant.key == "coolant_temp_c")
        #expect(coolant.value(try #require(ELMResponse.data("41 05 7B", pid: 0x05))) == 83)
        let trim = try #require(OBDPID.named(["0107"]).found.first)
        #expect(trim.value([0x8A]) == 7.81)
        let voltage = try #require(OBDPID.named(["module_voltage_v"]).found.first)
        #expect(voltage.value([0x37, 0x6E]) == 14.19)
        let odometer = try #require(OBDPID.named(["odometer_km"]).found.first)
        #expect(odometer.value([0x00, 0x1E, 0x84, 0x80]) == 200_000)
        #expect(OBDPID.named(["rpm", "boost", "0x0D"]).unknown == ["boost"])
        #expect(OBDPID.named(["rpm", "0C"]).found.count == 1)
    }

    @Test func theFirstModuleThatAnswersIsRead() {
        // Two engine modules answer the same request, headers off.
        let text = "SEARCHING...\r410D32\r410D00\r\r"
        #expect(ELMResponse.data(text, pid: 0x0D) == [0x32])
        #expect(ELMResponse.data("NO DATA", pid: 0x0D) == nil)
    }

    @Test func supportedPIDsComeFromTheBitmask() {
        // 0100 → BE 1F A8 13: 01, 03–07, 0C–10, 11, 13, 15, 1C, 1F, 20.
        let pids = ELMResponse.supported([0xBE, 0x1F, 0xA8, 0x13], base: 0x00)
        #expect(pids.contains(0x01) && pids.contains(0x0C) && pids.contains(0x0D) && pids.contains(0x20))
        #expect(!pids.contains(0x02) && !pids.contains(0x0A))
        #expect(ELMResponse.supported([0x80, 0, 0, 0], base: 0x20) == [0x21])
    }

    @Test func troubleCodesOnCAN() {
        // Two codes, P0301 and P0420, after the count byte.
        #expect(ELMResponse.troubleCodes("43020301042000\r\r", mode: 0x03, can: true) == ["P0301", "P0420"])
        // No code at all.
        #expect(ELMResponse.troubleCodes("4300\r", mode: 0x03, can: true) == [])
        // Several frames: the length line, then indexed frames joined back.
        let long = "00A\r0:430401010202\r1:03030404000000\r"
        #expect(ELMResponse.troubleCodes(long, mode: 0x03, can: true) == ["P0101", "P0202", "P0303", "P0404"])
        // Pending codes, another system letter.
        #expect(ELMResponse.troubleCodes("4701C123\r", mode: 0x07, can: true) == ["U0123"])
    }

    @Test func troubleCodesOnOlderBuses() {
        let text = "43 01 33 00 00 00 00\r43 02 34 C1 23 00 00\r"
        #expect(ELMResponse.troubleCodes(text, mode: 0x03, can: false) == ["P0133", "P0234", "U0123"])
    }

    @Test func codesSpellTheirSystem() {
        #expect(ELMResponse.troubleCode(0x01, 0x33) == "P0133")
        #expect(ELMResponse.troubleCode(0x41, 0x23) == "C0123")
        #expect(ELMResponse.troubleCode(0x92, 0x34) == "B1234")
        #expect(ELMResponse.troubleCode(0xD0, 0x01) == "U1001")
        #expect(ELMResponse.troubleCode(0x00, 0x00) == nil)
    }

    @Test func vinOverCANAndOlderBuses() {
        let can = "014\r0:490201565233\r1:50304B424E4A4D\r2:30303030303031\r"
        #expect(ELMResponse.vin(can) == "VR3P0KBNJM0000001")
        let older = [
            "49020100000056", "49020252335030", "4902034B424E4A", "4902044D303030", "49020530303031",
        ].joined(separator: "\r")
        #expect(ELMResponse.vin(older) == "VR3P0KBNJM0000001")
    }

    @Test func adapterAnswers() {
        #expect(ELMResponse.voltage("12.6V\r") == 12.6)
        #expect(ELMResponse.voltage("14.2V>") == 14.2)
        #expect(ELMResponse.isCAN(protocolNumber: "A6\r"))
        #expect(ELMResponse.isCAN(protocolNumber: "7"))
        #expect(!ELMResponse.isCAN(protocolNumber: "A3"))
        let on = ELMResponse.monitorStatus([0x82, 0x07, 0xE5, 0x00])
        #expect(on?.milOn == true && on?.codes == 2)
        let off = ELMResponse.monitorStatus([0x00])
        #expect(off?.milOn == false && off?.codes == 0)
    }

    @Test func failuresAreToldInFrench() {
        #expect(ELMResponse.failure("SEARCHING...\rUNABLE TO CONNECT\r")?.contains("contact") == true)
        #expect(ELMResponse.failure("CAN ERROR")?.contains("CAN") == true)
        #expect(ELMResponse.failure("?\r") != nil)
        #expect(ELMResponse.failure("NO DATA\r") == nil)
        #expect(ELMResponse.failure("410C1AF8") == nil)
        #expect(ELMResponse.isNoData("NO DATA"))
    }

    @Test func onePIDCanHoldSeveralFigures() throws {
        // 0x7C: particle filter inlet and outlet temperatures, after the byte that says which are there.
        let figures = OBDPID.named(["7C"]).found
        #expect(figures.map(\.key) == ["dpf_inlet_temp_c", "dpf_outlet_temp_c"])
        let data: [UInt8] = [0x03, 0x18, 0x9C, 0x12, 0xC0]
        #expect(figures.map { $0.value(data) } == [590, 440])
        #expect(OBDPID.requests(figures).count == 1)
        let o2 = try #require(OBDPID.named(["o2_s2_v"]).found.first)
        #expect(o2.value([0x5A, 0x80]) == 0.45)
    }

    @Test func everyComputerSaysItsCodes() {
        // UDS 59 02 <mask>, then code, failure type, status: one failing now, one stored.
        let uds = "00B\r0:5902FFD20800\r1:0190030008\r"
        #expect(ModuleFaults.uds(uds) == [ModuleFault(code: "U1208-00", current: true), ModuleFault(code: "B1003-00", current: false)])
        #expect(ModuleFaults.uds("5902FF\r") == [])
        #expect(ModuleFaults.uds("7F1911\r") == nil)
        // KWP 57 <count>, then code and status.
        #expect(ModuleFaults.kwp("5702D20860910320\r") == [ModuleFault(code: "U1208", current: nil), ModuleFault(code: "B1103", current: nil)])
    }

    @Test func readinessOfADiesel() {
        // B: compression ignition, misfire and components available, components incomplete; C/D: PM filter incomplete, EGR done.
        let monitors = Readiness.monitors([0x00, 0x4D, 0xC0, 0x40])
        #expect(monitors == ["misfire": "complete", "components": "incomplete", "pm_filter": "incomplete", "egr_vvt": "complete"])
        #expect(Readiness.ignition([0x00, 0x4D]) == "diesel")
        #expect(Readiness.ignition([0x00, 0x07]) == "petrol")
    }

    @Test func selfTestsAgainstTheirLimits() {
        // Catalyst bank 1: two tests, the second one out of its limits.
        let text = "013\r0:462101100050\r1:00000100210210\r2:01F4000000C8\r"
        let results = OnBoardTests.results(text)
        #expect(results.count == 2)
        #expect(results.map(\.passed) == [true, false])
        #expect(OnBoardTests.name(0x21) == "Catalyst bank 1")
        #expect(OnBoardTests.name(0xA4) == "Misfire, cylinder 3")
        #expect(OnBoardTests.name(0x02) == "Oxygen sensor B1S2")
    }
}

import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CarLog, carAlert, parseReading } from "../src/car/log";
import { NuoTools, toolDefinitions } from "../src/mcp/nuo-server";
import { NUO_TOOL_RULES } from "../src/relay/whitelist";
import { startTestApp, type TestApp } from "./helpers";

const LOCAL = "local-car-test-token";
const NOW = Date.parse("2026-12-16T09:00:00Z");
let t: TestApp | undefined;
let dir: string | undefined;

afterEach(async () => {
  await t?.close();
  t = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

function log(now = NOW) {
  dir = mkdtempSync(join(tmpdir(), "nuo-car-"));
  return new CarLog(join(dir, "car-log.json"), () => now);
}

/** What the iPhone sends when it gets in the car: obd_codes' answer with the snapshot's figures beside it. */
const drive = (id: string, at: string, extra: Record<string, unknown> = {}) => ({
  id,
  at,
  kind: "auto",
  adapter: "OBDLink CX",
  protocol: "AUTO, ISO 15765-4 (CAN 11/500)",
  vin: "VR3UHZKXZKT000001",
  check_engine_light: false,
  codes_count: 0,
  stored: [],
  pending: [],
  permanent: [],
  battery_v: 12.6,
  coolant_temp_c: 18,
  fuel_level_pct: 62.35,
  odometer_km: 48210.4,
  ...extra,
});

describe("car readings", () => {
  test("a reading keeps its figures, codes and facts, and nothing else", () => {
    const r = parseReading(
      { ...drive("a", "2026-12-15T07:58:00Z"), stored: ["P0301", "nope", "P0301"], values: { rpm: 812 }, samples: [{ rpm: 1 }], "Bad Key": 3, script: "<x>" },
      NOW,
    )!;
    expect(r.stored).toEqual(["P0301"]);
    expect(r.values).toEqual({ coolant_temp_c: 18, fuel_level_pct: 62.35, odometer_km: 48210.4, rpm: 812 });
    expect(r.vin).toBe("VR3UHZKXZKT000001");
    expect(r.kind).toBe("auto");
    expect(parseReading({ id: "x", at: "demain" }, NOW)).toBeUndefined();
    expect(parseReading({ id: "x", at: "2027-02-01T00:00:00Z" }, NOW)).toBeUndefined();
  });

  test("a reading sent twice is kept once", () => {
    const car = log();
    expect(car.add({ readings: [drive("a", "2026-12-15T07:58:00Z")] }).added).toBe(1);
    expect(car.add({ readings: [drive("a", "2026-12-15T07:58:00Z"), drive("b", "2026-12-16T08:01:00Z")] }).added).toBe(1);
    expect(car.readings().map((r) => r.id)).toEqual(["a", "b"]);
  });

  test("a new code rings once; the same code the next day does not", () => {
    const car = log();
    expect(car.add({ readings: [drive("a", "2026-12-14T07:58:00Z")] }).signal).toBeUndefined();
    const lit = car.add({ readings: [drive("b", "2026-12-15T07:58:00Z", { check_engine_light: true, codes_count: 1, stored: ["P0420"] })] });
    expect(lit.signal).toEqual({ codes: ["P0420"], lit: true });
    expect(carAlert(lit.signal!, "fr")).toEqual({
      title: "Voiture : voyant moteur allumé",
      body: "P0420 relevé par le boîtier OBD. Demande à un bot ce que ça veut dire.",
    });
    expect(car.add({ readings: [drive("c", "2026-12-16T07:58:00Z", { check_engine_light: true, stored: ["P0420"] })] }).signal).toBeUndefined();
    // A pending code, the light still on: rings for the code only.
    expect(car.add({ readings: [drive("d", "2026-12-16T08:30:00Z", { check_engine_light: true, stored: ["P0420"], pending: ["P0301"] })] }).signal).toEqual({ codes: ["P0301"], lit: false });
  });

  test("the whole diagnosis is kept: freeze frame, readiness, every computer's codes, the self-tests", () => {
    const r = parseReading(
      drive("a", "2026-12-15T07:58:00Z", {
        engine_type: "diesel",
        readiness: { misfire: "complete", pm_filter: "incomplete", bogus: "maybe" },
        freeze_frame: { code: "P2002", rpm: 2140, coolant_temp_c: 88, dpf_delta_pressure_kpa: 31.5 },
        modules: [
          { module: "BSI", protocol: "UDS", codes: [{ code: "U1208-00", current: false }, { code: "nope" }] },
          { module: "Airbag", answered: false },
        ],
        tests: [{ monitor: "Particulate filter bank 1", test: "01", value: 420, min: 0, max: 400, passed: true }],
      }),
      NOW,
    )!;
    expect(r.engine_type).toBe("diesel");
    expect(r.readiness).toEqual({ misfire: "complete", pm_filter: "incomplete" });
    expect(r.freeze_frame).toEqual({ code: "P2002", values: { rpm: 2140, coolant_temp_c: 88, dpf_delta_pressure_kpa: 31.5 } });
    expect(r.modules).toEqual([
      { module: "BSI", answered: true, protocol: "UDS", codes: [{ code: "U1208-00", current: false }] },
      { module: "Airbag", answered: false, codes: [] },
    ]);
    // Passed is worked out again from the limits.
    expect(r.tests![0]!.passed).toBe(false);
  });

  test("a computer's new code rings, but not its old codes the first time they are read", () => {
    const car = log();
    const bsi = (codes: string[]) => ({ modules: [{ module: "BSI", codes: codes.map((code) => ({ code })) }] });
    expect(car.add({ readings: [drive("a", "2026-12-15T07:58:00Z", bsi(["U1208-00"]))] }).signal).toBeUndefined();
    expect(car.add({ readings: [drive("b", "2026-12-16T07:58:00Z", bsi(["U1208-00", "B1003-00"]))] }).signal).toEqual({ codes: ["BSI B1003-00"], lit: false });
    const h = car.history({}) as any;
    expect(h.codes.map((c: any) => [c.code, c.still_present])).toEqual([
      ["BSI U1208-00", true],
      ["BSI B1003-00", true],
    ]);
    expect(h.readings[0].modules).toEqual([{ module: "BSI", codes: [{ code: "U1208-00" }, { code: "B1003-00" }] }]);
  });

  test("a backlog sent days later goes in the history without ringing", () => {
    const car = log();
    car.add({ readings: [drive("a", "2026-12-01T07:58:00Z")] });
    expect(car.add({ readings: [drive("b", "2026-12-03T07:58:00Z", { stored: ["P0128"] })] }).signal).toBeUndefined();
  });

  test("car_history gives the latest reading, the codes over time and the distance driven", () => {
    const car = log();
    car.add({
      readings: [
        drive("a", "2026-12-10T07:58:00Z"),
        drive("b", "2026-12-12T07:58:00Z", { stored: ["P0128"], odometer_km: 48390 }),
        { id: "c", at: "2026-12-14T21:00:00Z", kind: "auto", adapter: "OBDLink CX", ignition: "off", battery_v: 12.1 },
        drive("d", "2026-12-15T07:58:00Z", { odometer_km: 48502.6 }),
      ],
    });
    const h = car.history({ days: 30, values: ["odometer_km"] }) as any;
    expect(h.latest.id).toBe("d");
    expect(h.latest.values).toEqual({ odometer_km: 48502.6 });
    expect(h.codes).toEqual([{ code: "P0128", kinds: ["stored"], first_seen: "2026-12-12T07:58:00.000Z", last_seen: "2026-12-12T07:58:00.000Z", still_present: false }]);
    expect(h.distance_km).toBe(292);
    expect(h.readings.map((r: any) => r.id)).toEqual(["d", "c", "b", "a"]);
    expect(h.readings[1]).toMatchObject({ ignition: "off", battery_v: 12.1 });
    expect((log().history({}) as any).note).toContain("No reading yet");
  });
});

describe("car routes", () => {
  test("the iPhone sends its readings, a new code rings every device, and the bots read the history", async () => {
    t = await startTestApp({ localToken: LOCAL });
    const now = new Date().toISOString();
    const sent = await t.api("POST", "/api/device/car/readings", { readings: [drive("r1", now, { check_engine_light: true, stored: ["P0301"] })] });
    expect(sent).toEqual({ status: 200, data: { added: 1 } });
    expect(t.pusher.sent.map((s) => s.payload.title)).toEqual(["Car: check engine light on"]);
    expect(t.pusher.sent[0]!.payload.body).toContain("P0301");
    expect((await t.api("POST", "/api/device/car/readings", { readings: [drive("r1", now)] })).data).toEqual({ added: 0 });
    expect((await t.api("POST", "/api/device/car/readings", { readings: "x" })).status).toBe(400);

    const tools = new NuoTools({ url: t.base, token: LOCAL, botId: "cobot" });
    const history = JSON.parse(await tools.call("car_history", { days: 7 }));
    expect(history.latest).toMatchObject({ id: "r1", stored: ["P0301"], check_engine_light: true });
  });

  test("the bots get the tools, and a relay turn none of them", () => {
    const names = toolDefinitions().map((d) => d.name);
    for (const n of ["obd_read", "obd_codes", "obd_modules", "obd_tests", "obd_clear_codes", "car_history"]) {
      expect(names).toContain(n);
      expect(NUO_TOOL_RULES[n]).toBe("refused");
    }
  });
});

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { effectiveInstructions } from "../src/bots/instructions";
import { buildPart, checkFile, type Report } from "../src/parts/build";
import { readSTL } from "../src/parts/files";
import { findForma, sendToForma, type Forma } from "../src/parts/forma";
import { EXAMPLE, guide } from "../src/parts/guide";
import { analyse, boxSize, type Vec } from "../src/parts/mesh";
import { prepareProfileRuntime } from "../src/profiles/runtime";
import { botConfig } from "./helpers";

const CLI = join(import.meta.dir, "../src/parts/cli.ts");
let dir: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "nuo-parts-"));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const path = (name: string) => join(dir, name);
const write = (name: string, code: string) => {
  writeFileSync(path(name), code);
  return path(name);
};
const at = (r: Report, level: string) => r.lines.filter((l) => l.level === level).map((l) => l.text);
const png = (file: string) => {
  const bytes = readFileSync(file);
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
};

describe("the guide's phone stand", () => {
  test("is a closed solid that holds the phone without touching it or tipping over", async () => {
    const r = await buildPart(write("support.js", EXAMPLE), path("support"));
    expect(at(r, "error")).toEqual([]);
    expect(at(r, "ok")).toContain("closed solid");
    expect(at(r, "ok")).toContain("Stand and iPhone are 0.30 mm apart at the closest");
    expect(at(r, "ok").some((l) => l.startsWith("with iPhone, the centre of mass is") && l.endsWith("inside the edge of the foot"))).toBe(true);
    expect(r.files.map((f) => f.path)).toEqual([path("support.stl"), path("support.step"), path("support.png")]);
    expect(png(path("support.png"))).toEqual([1440, 840]);
    expect(readFileSync(path("support.step"), "utf8")).toStartWith("ISO-10303-21");
    // Laid on its side for printing: its width is its height on the bed.
    const a = analyse(readSTL(new Uint8Array(readFileSync(path("support.stl")))), 0.8);
    expect(a.openEdges).toBe(0);
    expect(boxSize(a.box)[2]).toBeCloseTo(64, 1);
    expect(a.box.min[2]).toBeCloseTo(0, 4);
  }, 30_000);
});

describe("checks", () => {
  test("a phone too heavy for its foot, and one that runs into the part", async () => {
    const script = (y: number, z: number) => `export default ({ drawRoundedRectangle: r }) => ({
      parts: [{ name: "Socle", shape: r(60, 30, 4).sketchOnPlane("XY").extrude(6) }],
      references: [{ name: "iPhone", shape: r(70, 9, 2).sketchOnPlane("XY").extrude(150).translate(0, ${y}, ${z}), mass: 204 }],
    })`;
    const tipping = await buildPart(write("bascule.js", script(40, 7)), path("bascule"));
    expect(at(tipping, "error")[0]).toMatch(/^it tips over with iPhone: the centre of mass is \d+\.\d mm outside the foot$/);
    const colliding = await buildPart(write("choc.js", script(0, 3)), path("choc"));
    expect(at(colliding, "warning").some((l) => /^Socle and iPhone overlap by \d+\.\d mm³/.test(l))).toBe(true);
  }, 30_000);

  test("a shelf in the air, a wall too thin, two loose pieces, a part larger than the bed", async () => {
    const r = await buildPart(
      write(
        "etagere.js",
        `export default ({ drawRectangle: r }) => ({ parts: [
          { name: "Potence", shape: r(10, 60).sketchOnPlane("XY").extrude(40).fuse(r(60, 60).translate(25, 0).sketchOnPlane("XY", 40).extrude(4)) },
          { name: "Voile", shape: r(60, 0.4).translate(0, 50).sketchOnPlane("XY").extrude(20) },
          { name: "Règle", shape: r(300, 20).translate(0, 100).sketchOnPlane("XY").extrude(4) },
        ] })`,
      ),
      path("etagere"),
    );
    expect(at(r, "warning").some((l) => l.startsWith("Potence: 30.0 cm² of flat ceilings"))).toBe(true);
    expect(at(r, "warning").some((l) => l.startsWith("Voile: walls down to 0.40 mm"))).toBe(true);
    expect(at(r, "error")).toEqual([expect.stringContaining("Règle: 300.0 × 20.0 × 4.0 mm on the bed, too large for a 256 × 256 × 256 mm printer")]);
    const loose = await buildPart(write("epars.js", `export default ({ drawCircle: c }) => c(10).sketchOnPlane("XY").extrude(5).fuse(c(10).translate(40, 0).sketchOnPlane("XY").extrude(5))`), path("epars"));
    expect(at(loose, "warning")).toContain("2 pieces that do not touch each other: join them, or make them separate parts");
  }, 30_000);

  test("a plate laid on its raised letters hangs over the bed", async () => {
    const r = await buildPart(write("plaque.js", `export default ({ drawRectangle: r }) => r(12, 12).sketchOnPlane("XY").extrude(0.6).fuse(r(60, 40).sketchOnPlane("XY", 0.6).extrude(3))`), path("plaque"));
    expect(at(r, "warning").some((l) => l.includes("cm² of flat ceilings"))).toBe(true);
    expect(at(r, "ok")).not.toContain("prints without supports");
  }, 30_000);

  test("a file from elsewhere, open on one side", async () => {
    const corners: Vec[] = [[0, 0, 0], [20, 0, 0], [0, 20, 0], [0, 0, 20]];
    const faces = [[0, 2, 1], [0, 1, 3], [0, 3, 2]];
    const file = path("coin.stl");
    writeFileSync(file, `solid coin\n${faces.map((f) => `facet normal 0 0 0\nouter loop\n${f.map((i) => `vertex ${corners[i]!.join(" ")}`).join("\n")}\nendloop\nendfacet`).join("\n")}\nendsolid coin\n`);
    const r = await checkFile(file, path("coin"));
    expect(at(r, "error")).toEqual(["the surface is not closed (3 open edges): a slicer would guess what is inside"]);
    expect(png(path("coin.png"))).toEqual([1440, 840]);
  });
});

describe("scripts", () => {
  test("several parts: one 3MF assembled with its colors, one STL each to print", async () => {
    const r = await buildPart(
      write(
        "boite.js",
        `export const params = { hauteur: 20 };
        export default ({ drawRoundedRectangle: r, softFillet }, p) => ({ parts: [
          { name: "Boîte à vis", color: "#E8E4DA", shape: r(50, 40, 6).sketchOnPlane("XY").extrude(p.hauteur).shell(2, (f) => f.inPlane("XY", p.hauteur)) },
          { name: "Couvercle", color: "#D1642E", shape: softFillet(r(50, 40, 6).sketchOnPlane("XY", p.hauteur).extrude(3), 50, (e) => e.inPlane("XY", p.hauteur + 3)), lay: (s) => s.rotate(180, [0, 0, 0], [1, 0, 0]) },
        ] })`,
      ),
      path("boite"),
      { params: { hauteur: "30" } },
    );
    expect(r.files.map((f) => f.path)).toEqual(["boite.3mf", "boite-boite-a-vis.stl", "boite-couvercle.stl", "boite.step", "boite.png"].map(path));
    const lid = analyse(readSTL(new Uint8Array(readFileSync(path("boite-couvercle.stl")))), 0);
    expect(boxSize(lid.box)[2]).toBeCloseTo(3, 3);
    expect(at(r, "ok").some((l) => l.startsWith("Boîte à vis: 50.0 × 40.0 × 30.0 mm"))).toBe(true);
    expect(at(r, "ok")).toContain("Boîte à vis and Couvercle touch, without overlapping");
    expect(at(r, "warning").some((l) => l.startsWith("a fillet of 50 mm did not fit its edges"))).toBe(true);
    const unzipped = Bun.spawnSync(["unzip", "-p", path("boite.3mf"), "3D/3dmodel.model"]).stdout.toString();
    expect(unzipped).toContain('<base name="Couvercle" displaycolor="#D1642EFF"/>');
    expect(unzipped.match(/<item /g)).toHaveLength(2);
  }, 30_000);

  test("a mistake says where it is, and an unknown parameter which ones exist", async () => {
    const run = (code: string, params?: Record<string, string>) => {
      const name = `faux-${Bun.hash(code)}.js`;
      return buildPart(write(name, code), path("faux"), { params });
    };
    expect(run(`export default (cad) => {\n  return cad.drawCarre(10);\n}`)).rejects.toThrow(/^faux-\d+\.js, line 2: .*drawCarre/);
    expect(run(`export default (cad) => cad.drawCircle(10)`)).rejects.toThrow("the script must return a solid");
    expect(run(`export const params = { angle: 65 };\nexport default (cad) => cad.makeSphere(10)`, { angel: "70" })).rejects.toThrow('the script has no parameter "angel" (it has: angle)');
  }, 30_000);
});

describe("the command", () => {
  test("fails when the part cannot be printed, and prints the report", () => {
    write("poutre.js", `export default ({ drawRectangle: r }) => r(400, 20).sketchOnPlane("XY").extrude(10)`);
    const run = Bun.spawnSync([process.execPath, "run", CLI, "build", "poutre.js", "--bed", "180x180x180"], { cwd: dir });
    expect(run.exitCode).toBe(1);
    expect(run.stdout.toString()).toContain("ERROR   400.0 × 20.0 × 10.0 mm on the bed, too large for a 180 × 180 × 180 mm printer");
    expect(run.stdout.toString()).toContain("poutre.png");
  }, 30_000);

  test("a profile's agents run it from the runtime folder alone", async () => {
    const runtime = path("runtime");
    mkdirSync(runtime);
    await prepareProfileRuntime(runtime);
    write("cale.js", `export default ({ drawCircle: c }) => c(20).sketchOnPlane("XY").extrude(10)`);
    const run = Bun.spawnSync([join(runtime, "bin", "nuo-part"), "build", "cale.js"], { cwd: dir });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(0);
    expect(Bun.spawnSync([join(runtime, "bin", "nuo-part"), "guide"]).stdout.toString()).toBe(`${guide("nuo-part")}\n`);
  }, 30_000);
});

test("bots with a shell are told of the workshop, read-only ones are not", () => {
  const text = (permissionPolicy: "auto" | "ask" | "readonly", forma = false) => effectiveInstructions(botConfig({ permissionPolicy }), undefined, "", undefined, undefined, "", undefined, undefined, { cli: "nuo-part", forma });
  expect(text("auto")).toContain("`nuo-part guide` first");
  expect(text("ask")).toContain("`nuo-part build artifacts/<name>.js`");
  expect(text("readonly", true)).not.toContain("nuo-part");
  expect(text("auto")).not.toContain("Forma");
  expect(text("auto", true)).toContain("`nuo-part forma`");
});

describe("Forma, the printing app", () => {
  const TOKEN = "agent-token";
  /** A Forma server that answers what the real one does (its docs/API.md), and keeps what it was asked. */
  function server(over: { alerts?: object[]; status?: string } = {}) {
    const asked: { route: string; body: any }[] = [];
    let looks = 0;
    const http = Bun.serve({
      port: 0,
      async fetch(req) {
        const { pathname, search } = new URL(req.url);
        const raw = req.headers.get("content-type") === "application/octet-stream";
        asked.push({ route: `${req.method} ${pathname}${search}`, body: raw ? (await req.arrayBuffer()).byteLength : req.method === "POST" ? await req.json() : undefined });
        if (req.headers.get("authorization") !== `Bearer ${TOKEN}`) return Response.json({ error: { code: "unauthorized", message: "Jeton refusé." } }, { status: 401 });
        const request = (status: string) => ({ id: "r1", status, estimatedSeconds: 5400, estimatedGrams: 41.6, warnings: [], errorMessage: status === "failed" ? "OrcaSlicer a échoué." : null });
        if (pathname === "/v1/assets") return Response.json({ id: "a1", watertight: true }, { status: 201 });
        if (pathname.startsWith("/v1/print-requests")) return Response.json(request(req.method === "POST" || looks++ < 1 ? "slicing" : (over.status ?? "awaitingConfirmation")));
        const version = pathname.endsWith("/versions") ? 2 : 1;
        return Response.json({ summary: { id: "d1", name: asked.at(-1)!.body.recipe.name, version, size: [40, 40, 10], evaluationFailed: false }, issues: [], report: { alerts: over.alerts ?? [] } }, { status: 201 });
      },
    });
    return { asked, http, forma: { url: `http://localhost:${http.port}/mcp`, token: TOKEN } as Forma };
  }

  test("is found through its tool server, with the token its env file holds", () => {
    const env = write("forma.env", "FORMA_AGENT_TOKEN=abc\n");
    const tools = write("tools.json", JSON.stringify([{ id: "forma", name: "Forma", command: "bun", envFile: env, env: { MCP_URL: "https://forma.example.com/mcp", MCP_TOKEN_VAR: "FORMA_AGENT_TOKEN", MCP_ADDRESS: "192.0.2.54" } }]));
    expect(findForma(tools)).toEqual({ url: "https://forma.example.com/mcp", token: "abc", address: "192.0.2.54" });
    expect(findForma(write("none.json", "[]"))).toBeUndefined();
    expect(findForma(path("missing.json"))).toBeUndefined();
  });

  test("gets a part, its corrected version, and a print request the user confirms", async () => {
    const { asked, http, forma } = server();
    try {
      await buildPart(write("rond.js", `export default ({ drawCircle: c }) => c(20).sketchOnPlane("XY").extrude(10)`), path("rond"));
      const first = await sendToForma(forma, path("rond.stl"), { name: "Cale ronde" });
      expect(first.ok).toBe(true);
      expect(first.lines[0]).toBe('In Forma: "Cale ronde", design d1, version 1, 40 × 40 × 10 mm');
      expect(asked.map((a) => a.route)).toEqual(["POST /v1/assets?filename=rond.stl", "POST /v1/designs"]);
      expect(asked[0]!.body).toBe(readFileSync(path("rond.stl")).length);
      expect(asked[1]!.body.recipe).toEqual({
        version: 1, name: "Cale ronde", units: "mm", source: { site: "file", title: "Cale ronde" },
        parts: [{ id: "piece", name: "Cale ronde", root: { op: "mesh", asset: "a1" } }],
      });
      asked.length = 0;
      const second = await sendToForma(forma, path("rond.stl"), { design: "d1", print: { material: "PETG" }, pause: 1 });
      expect(asked.map((a) => a.route)).toEqual(["POST /v1/assets?filename=rond.stl", "POST /v1/designs/d1/versions", "POST /v1/print-requests", "GET /v1/print-requests/r1", "GET /v1/print-requests/r1"]);
      expect(asked[2]!.body).toEqual({ designId: "d1", version: 2, settings: { material: "PETG" } });
      expect(second).toMatchObject({ ok: true });
      expect(second.lines.at(-1)).toStartWith("Print request ready, 90 min, 42 g of PETG. Nothing prints yet");
    } finally {
      http.stop(true);
    }
  }, 30_000);

  test("keeps the pieces and colors of a 3MF, centred on the bed", async () => {
    const { asked, http, forma } = server();
    try {
      await buildPart(
        write("duo.js", `export default ({ makeCylinder: c }) => ({ parts: [
          { name: "Fond & bord", color: "#c12e1f", shape: c(10, 4, [30, 0, 5]) }, { name: "Étoile", color: "#FFFFFF", shape: c(5, 2, [30, 0, 9]) }] })`),
        path("duo"),
      );
      await sendToForma(forma, path("duo.3mf"));
      const { parts } = asked[1]!.body.recipe;
      expect(parts.map((p: any) => [p.id, p.name, p.color, p.root.child])).toEqual([
        ["piece-1-fond-bord", "Fond & bord", "#C12E1F", { op: "mesh", asset: "a1", object: 0, place: false }],
        ["piece-2-etoile", "Étoile", "#FFFFFF", { op: "mesh", asset: "a1", object: 1, place: false }],
      ]);
      const [x, y, z] = parts[0].root.v;
      expect(x).toBeCloseTo(-30, 0);
      expect(y).toBeCloseTo(0, 0);
      expect(z).toBeCloseTo(0, 3);
    } finally {
      http.stop(true);
    }
  }, 30_000);

  test("is in the guide only when it is there", () => {
    expect(guide("nuo-part", true)).toContain("`nuo-part forma artifacts/<name>.stl");
    expect(guide("nuo-part")).not.toContain("Forma");
  });

  test("says what is wrong: a part it cannot print, a refusal, a failed slicing", async () => {
    const file = path("rond.stl");
    const bad = server({ alerts: [{ severity: "blocking", title: "Trop grand", message: "190 mm" }, { severity: "info", title: "Note", message: "x" }] });
    const failed = server({ status: "failed" });
    try {
      const r = await sendToForma(bad.forma, file, { print: { material: "PLA" } });
      expect(r.ok).toBe(false);
      expect(r.lines).toContain("ERROR   Trop grand: 190 mm");
      expect(bad.asked.some((a) => a.route.includes("print-requests"))).toBe(false);
      expect((await sendToForma(failed.forma, file, { print: { material: "PLA" }, pause: 1 })).lines.at(-1)).toBe("ERROR   the print request is failed: OrcaSlicer a échoué.");
      await expect(sendToForma({ ...bad.forma, token: "x" }, file)).rejects.toThrow("Forma refused (401): Jeton refusé.");
    } finally {
      bad.http.stop(true);
      failed.http.stop(true);
    }
  });
});

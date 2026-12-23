import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Mesh } from "../mesh";
import type { PackedMesh, PageData } from "./data";

/** The page a part is shown on: to turn around, cut, measure, try and print. One file, no network. */

const base64 = (a: Float32Array | Uint32Array | Uint8Array) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString("base64");

export const packFloats = (v: Float32Array) => base64(v);
export const packShares = (v: Float32Array) => base64(Uint8Array.from(v, (x) => Math.round(x * 255)));
export const packMesh = (m: Mesh): PackedMesh => ({ points: base64(Float32Array.from(m.points)), faces: base64(m.faces) });

const CLIENT = new URL("./client/main.ts", import.meta.url);

/** The page's script: bundled beforehand for a profile's agents (src/profiles/runtime.ts), else on the spot. */
export async function pageScript(): Promise<string> {
  if (process.env.NUO_PART_PAGE) return readFile(process.env.NUO_PART_PAGE, "utf8");
  const built = await Bun.build({ entrypoints: [fileURLToPath(CLIENT)], target: "browser", minify: true });
  if (!built.success) throw new Error(`cannot bundle the 3D page: ${built.logs.map(String).join("; ")}`);
  return built.outputs[0]!.text();
}

const html = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** Inside a script element, only "</" and "<!--" could end it. */
const inScript = (s: string) => s.replace(/<(?=[/!])/g, "\\x3C");

export async function writePage(data: PageData): Promise<string> {
  const script = await pageScript();
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:">
<title>${html(data.title)}</title>
</head>
<body>
<script type="application/json" id="part">${JSON.stringify(data).replace(/</g, "\\u003C")}</script>
<script type="module">${inScript(script)}</script>
</body>
</html>
`;
}

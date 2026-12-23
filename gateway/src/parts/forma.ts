import { basename, extname, join } from "node:path";
import { FORMA, ToolCatalog } from "../bots/catalog";
import { endpoint, tokenFromEnvironment } from "../bots/http-tool";
import { defaultGlobal } from "../paths";
import { PartError, slug } from "./build";
import { objectsOf3MF } from "./files";
import type { Vec } from "./mesh";

/**
 * Hands a part to Forma, the app that slices and prints: the file goes in its library, then a design that shows it.
 * Its server is the one of the `forma` tool server (config/tools.json), with the same token. That token can ask for a
 * print but never start one: the user confirms in Forma.
 */

/** Its printer, a Bambu Lab A1 mini. */
export const FORMA_BED: Vec = [180, 180, 180];

export interface Forma {
  url: string;
  token: string;
  address?: string;
}

/** Undefined when this machine has no Forma, or for the agents of a profile, who cannot read the gateway's config. */
export function findForma(tools = join(defaultGlobal().config, "tools.json")): Forma | undefined {
  let env: Record<string, string> | undefined;
  try {
    env = new ToolCatalog(tools).specs([FORMA], {})[0]?.env;
  } catch {
    return undefined;
  }
  const token = env && tokenFromEnvironment(env);
  return env?.MCP_URL && token ? { url: env.MCP_URL, token, ...(env.MCP_ADDRESS ? { address: env.MCP_ADDRESS } : {}) } : undefined;
}

export interface SendOptions {
  name?: string;
  /** The design to give a new version to, instead of making another one. */
  design?: string;
  /** Asks for a print, with what it is made of. */
  print?: { material: string };
  /** Between two looks at the slicing; shorter in tests. */
  pause?: number;
}

interface Alert {
  severity: "blocking" | "warning" | "info";
  title: string;
  message: string;
}
interface Detail {
  summary: { id: string; name: string; version: number; size: Vec | null; evaluationFailed: boolean };
  issues: { message: string }[];
  report: { alerts: Alert[] } | null;
}
interface PrintRequest {
  id: string;
  status: string;
  estimatedSeconds: number | null;
  estimatedGrams: number | null;
  warnings: string[];
  errorMessage: string | null;
}

const SLICING_LIMIT = 170_000;

/** What to tell the bot, and whether something went wrong with the part. */
export async function sendToForma(forma: Forma, file: string, opts: SendOptions = {}): Promise<{ lines: string[]; ok: boolean }> {
  const kind = extname(file).toLowerCase();
  if (kind !== ".stl" && kind !== ".3mf") throw new PartError("Forma takes the .stl or the .3mf of a part");
  const bytes = new Uint8Array(await Bun.file(file).arrayBuffer());
  const objects = kind === ".3mf" ? objectsOf3MF(bytes) : [];
  if (!objects) throw new PartError(`${basename(file)} was not made by this workshop: the user can open it in Forma themselves`);

  const name = opts.name ?? basename(file, extname(file));
  const asset = await call<{ id: string }>(forma, "POST", `/v1/assets?filename=${encodeURIComponent(basename(file))}`, bytes);
  const recipe = { version: 1, name, units: "mm", source: { site: "file", title: name }, parts: partsOf(asset.id, name, objects) };
  const { summary, issues, report } = opts.design
    ? await call<Detail>(forma, "POST", `/v1/designs/${encodeURIComponent(opts.design)}/versions`, { recipe, message: "Nuo" })
    : await call<Detail>(forma, "POST", "/v1/designs", { recipe, message: "Nuo" });

  const alerts = report?.alerts ?? [];
  const lines = [
    `In Forma: "${summary.name}", design ${summary.id}, version ${summary.version}${summary.size ? `, ${summary.size.map((x) => Math.round(x * 10) / 10).join(" × ")} mm` : ""}`,
    ...issues.map((i) => `WARNING ${i.message}`),
    ...alerts.filter((a) => a.severity !== "info").map((a) => `${a.severity === "blocking" ? "ERROR  " : "WARNING"} ${a.title}: ${a.message}`),
  ];
  if (summary.evaluationFailed || alerts.some((a) => a.severity === "blocking")) {
    return { lines: [...lines, "Not ready to print: correct the part, then send it again with --design."], ok: false };
  }
  if (!opts.print) return { lines: [...lines, "The user finds it in Forma's library, and prints it from there."], ok: true };

  const sliced = await slice(forma, summary, opts.print.material, opts.pause ?? 3000);
  if (sliced.status === "awaitingConfirmation") {
    const time = sliced.estimatedSeconds ? `, ${Math.round(sliced.estimatedSeconds / 60)} min` : "";
    const weight = sliced.estimatedGrams ? `, ${Math.round(sliced.estimatedGrams)} g` : "";
    lines.push(...sliced.warnings.map((w) => `WARNING ${w}`), `Print request ready${time}${weight} of ${opts.print.material}. Nothing prints yet: the user confirms it in Forma, once the bed is clear.`);
    return { lines, ok: true };
  }
  if (sliced.status === "slicing") return { lines: [...lines, "Still slicing: the print request will wait for the user in Forma."], ok: true };
  return { lines: [...lines, `ERROR   the print request is ${sliced.status}${sliced.errorMessage ? `: ${sliced.errorMessage}` : ""}`], ok: false };
}

async function slice(forma: Forma, design: Detail["summary"], material: string, pause: number): Promise<PrintRequest> {
  let request = await call<PrintRequest>(forma, "POST", "/v1/print-requests", { designId: design.id, version: design.version, settings: { material } });
  for (const until = Date.now() + SLICING_LIMIT; request.status === "slicing" && Date.now() < until; ) {
    await Bun.sleep(pause);
    request = await call<PrintRequest>(forma, "GET", `/v1/print-requests/${request.id}`);
  }
  return request;
}

/** One part per object of the file, so that colors survive; together they are centred and rest on the bed. */
function partsOf(asset: string, name: string, objects: NonNullable<ReturnType<typeof objectsOf3MF>>) {
  if (!objects.length) return [{ id: "piece", name, root: { op: "mesh", asset } }];
  const side = (k: number) => [Math.min(...objects.map((o) => o.min[k]!)), Math.max(...objects.map((o) => o.max[k]!))] as const;
  const middle = (k: number) => -(side(k)[0] + side(k)[1]) / 2;
  const v = [middle(0), middle(1), -side(2)[0]].map((x) => Math.round(x * 1000) / 1000 || 0);
  return objects.map((o, i) => ({
    id: `piece-${i + 1}-${slug(o.name)}`.slice(0, 64),
    name: o.name,
    ...(o.color ? { color: o.color } : {}),
    root: { op: "translate", v, child: { op: "mesh", asset, ...(objects.length > 1 ? { object: i } : {}), place: false } },
  }));
}

async function call<T>(forma: Forma, method: string, path: string, body?: Uint8Array | object): Promise<T> {
  const { url, extra } = endpoint(new URL(path, forma.url).toString(), forma.address);
  const raw = body instanceof Uint8Array;
  let answer: Response;
  try {
    answer = await fetch(url, {
      method,
      headers: { ...extra.headers, authorization: `Bearer ${forma.token}`, ...(body ? { "content-type": raw ? "application/octet-stream" : "application/json" } : {}) },
      ...(body ? { body: raw ? (body as Uint8Array<ArrayBuffer>) : JSON.stringify(body) } : {}),
      ...extra.init,
      signal: AbortSignal.timeout(120_000),
    });
  } catch (e) {
    throw new PartError(`Forma cannot be reached: ${(e as Error)?.message ?? e}`);
  }
  const text = await answer.text();
  if (answer.ok) return JSON.parse(text) as T;
  let said = text.slice(0, 200);
  try {
    const { error } = JSON.parse(text);
    said = [error.message, ...(error.issues ?? []).map((i: { path: string; message: string }) => `${i.path}: ${i.message}`)].join("\n");
  } catch {}
  throw new PartError(`Forma refused (${answer.status}): ${said}`);
}

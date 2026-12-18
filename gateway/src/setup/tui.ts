import { existsSync, readFileSync } from "node:fs";
import { envFilePath, parseEnv } from "./envfile";

/**
 * A small terminal UI for `nuo setup`: menus moved with the arrow keys, check lists, text fields and notes. No
 * dependency: raw mode on stdin and ANSI sequences. Esc goes back a step, Ctrl-C leaves.
 */

const color = !process.env.NO_COLOR && process.stdout.isTTY;
const sgr = (code: string) => (s: string) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
export const c = {
  bold: sgr("1"),
  dim: sgr("2"),
  green: sgr("32"),
  yellow: sgr("33"),
  red: sgr("31"),
  cyan: sgr("36"),
  magenta: sgr("35"),
  inverse: sgr("7"),
};

const out = (s: string) => process.stdout.write(s);
const HIDE = "\x1b[?25l";
const SHOW = "\x1b[?25h";

export class Cancelled extends Error {
  constructor() {
    super("cancelled");
  }
}

export function interactive(): boolean {
  return !!process.stdin.isTTY && !!process.stdout.isTTY;
}

type Key = { name: "up" | "down" | "left" | "right" | "enter" | "space" | "backspace" | "escape" | "tab" | "char" | "ctrl-c"; ch?: string };

function parseKeys(data: string): Key[] {
  const keys: Key[] = [];
  for (let i = 0; i < data.length; ) {
    const rest = data.slice(i);
    const seq = (s: string, k: Key) => {
      if (rest.startsWith(s)) {
        keys.push(k);
        i += s.length;
        return true;
      }
      return false;
    };
    if (seq("\x1b[A", { name: "up" }) || seq("\x1bOA", { name: "up" }) || seq("\x1b[B", { name: "down" }) || seq("\x1bOB", { name: "down" })) continue;
    if (seq("\x1b[C", { name: "right" }) || seq("\x1b[D", { name: "left" })) continue;
    const ch = data[i]!;
    i++;
    if (ch === "\x1b") keys.push({ name: "escape" });
    else if (ch === "\r" || ch === "\n") keys.push({ name: "enter" });
    else if (ch === " ") keys.push({ name: "space", ch });
    else if (ch === "\t") keys.push({ name: "tab" });
    else if (ch === "\x7f" || ch === "\b") keys.push({ name: "backspace" });
    else if (ch === "\x03") keys.push({ name: "ctrl-c" });
    else if (ch >= " ") keys.push({ name: "char", ch });
  }
  return keys;
}

const queue: Key[] = [];
let waiting: ((k: Key) => void) | undefined;
let listening = false;

function onData(buf: Buffer) {
  for (const k of parseKeys(buf.toString("utf8"))) {
    if (waiting) {
      const w = waiting;
      waiting = undefined;
      w(k);
    } else queue.push(k);
  }
}

function startKeys() {
  if (listening) return;
  listening = true;
  process.stdin.setRawMode?.(true);
  process.stdin.resume();
  process.stdin.on("data", onData);
}

/** Gives the terminal back as it was: a child process (an agent's login, a QR code) can then use it. */
export function releaseTerminal() {
  if (!listening) return;
  listening = false;
  process.stdin.off("data", onData);
  process.stdin.setRawMode?.(false);
  process.stdin.pause();
  queue.length = 0;
  out(SHOW);
}

async function key(): Promise<Key> {
  startKeys();
  const k = queue.shift() ?? (await new Promise<Key>((r) => (waiting = r)));
  if (k.name === "ctrl-c") {
    releaseTerminal();
    out("\n");
    process.exit(130);
  }
  return k;
}

const width = () => Math.max(40, Math.min(process.stdout.columns || 80, 100));

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      if (visible(line).length + visible(word).length + 1 > max && line) {
        lines.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    lines.push(line);
  }
  return lines;
}

const visible = (s: string) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");

/** Draws a frame of lines in place of the previous one. */
class Frame {
  private height = 0;
  draw(lines: string[]) {
    let s = "";
    if (this.height) s += `\x1b[${this.height}A\r`;
    s += "\x1b[J";
    s += lines.join("\n") + "\n";
    out(s);
    this.height = lines.length;
  }
}

export function banner(title: string, subtitle?: string) {
  const w = Math.min(width(), 72);
  const line = "─".repeat(w - 2);
  out(`\n${c.cyan(`╭${line}╮`)}\n`);
  const row = (s: string) => out(`${c.cyan("│")} ${s}${" ".repeat(Math.max(0, w - 4 - visible(s).length))} ${c.cyan("│")}\n`);
  row(c.bold(title));
  if (subtitle) for (const l of wrap(subtitle, w - 4)) row(c.dim(l));
  out(`${c.cyan(`╰${line}╯`)}\n`);
}

export function step(n: number, total: number, title: string) {
  const dots = Array.from({ length: total }, (_, i) => (i < n ? c.green("●") : i === n ? c.cyan("●") : c.dim("○"))).join(" ");
  out(`\n${dots}  ${c.dim(`${n + 1}/${total}`)}  ${c.bold(title)}\n\n`);
}

export function note(text: string, kind: "info" | "ok" | "warn" | "error" = "info") {
  const mark = { info: c.cyan("ℹ"), ok: c.green("✔"), warn: c.yellow("!"), error: c.red("✖") }[kind];
  const lines = wrap(text, width() - 6);
  lines.forEach((l, i) => out(`  ${i === 0 ? mark : " "} ${l}\n`));
}

export function say(text = "") {
  for (const l of wrap(text, width() - 4)) out(`  ${l}\n`);
}

export type Choice<T> = { label: string; value: T; hint?: string; disabled?: string };

/** One choice among several; undefined on Esc. */
export async function select<T>(question: string, choices: Choice<T>[], opts: { initial?: number; back?: boolean } = {}): Promise<T | undefined> {
  let i = Math.max(0, opts.initial ?? choices.findIndex((ch) => !ch.disabled));
  const frame = new Frame();
  const help = c.dim(`↑↓ ${tr("to move", "pour choisir")}, ${tr("Enter to confirm", "Entrée pour valider")}${opts.back === false ? "" : `, Esc ${tr("to go back", "pour revenir")}`}`);
  out(HIDE);
  for (;;) {
    const lines = [`${c.cyan("?")} ${c.bold(question)}`];
    choices.forEach((ch, j) => {
      const on = j === i;
      const label = ch.disabled ? c.dim(ch.label) : on ? c.cyan(ch.label) : ch.label;
      const hint = ch.disabled ? c.dim(`  ${ch.disabled}`) : ch.hint ? c.dim(`  ${ch.hint}`) : "";
      lines.push(`${on ? c.cyan("❯") : " "} ${label}${hint}`);
    });
    lines.push(help);
    frame.draw(lines);
    const k = await key();
    if (k.name === "up") do i = (i - 1 + choices.length) % choices.length; while (choices[i]!.disabled);
    else if (k.name === "down" || k.name === "tab") do i = (i + 1) % choices.length; while (choices[i]!.disabled);
    else if (k.name === "enter") {
      frame.draw([`${c.green("✔")} ${c.bold(question)} ${c.dim("·")} ${c.cyan(choices[i]!.label)}`]);
      out(SHOW);
      return choices[i]!.value;
    } else if (k.name === "escape" && opts.back !== false) {
      frame.draw([`${c.dim("←")} ${c.dim(question)}`]);
      out(SHOW);
      return undefined;
    }
  }
}

/** Several choices, ticked with the space bar; undefined on Esc. */
export async function multiselect<T>(question: string, choices: (Choice<T> & { checked?: boolean })[]): Promise<T[] | undefined> {
  let i = 0;
  const on = choices.map((ch) => !!ch.checked);
  const frame = new Frame();
  out(HIDE);
  for (;;) {
    const lines = [`${c.cyan("?")} ${c.bold(question)}`];
    choices.forEach((ch, j) => {
      const box = on[j] ? c.green("◉") : c.dim("◯");
      const label = j === i ? c.cyan(ch.label) : ch.label;
      lines.push(`${j === i ? c.cyan("❯") : " "} ${box} ${label}${ch.hint ? c.dim(`  ${ch.hint}`) : ""}`);
    });
    lines.push(c.dim(`↑↓ ${tr("to move", "pour choisir")}, ${tr("Space to tick", "Espace pour cocher")}, ${tr("Enter to confirm", "Entrée pour valider")}, Esc ${tr("to go back", "pour revenir")}`));
    frame.draw(lines);
    const k = await key();
    if (k.name === "up") i = (i - 1 + choices.length) % choices.length;
    else if (k.name === "down" || k.name === "tab") i = (i + 1) % choices.length;
    else if (k.name === "space") on[i] = !on[i];
    else if (k.name === "enter") {
      const picked = choices.filter((_, j) => on[j]);
      frame.draw([`${c.green("✔")} ${c.bold(question)} ${c.dim("·")} ${c.cyan(picked.map((p) => p.label).join(", ") || tr("none", "aucune"))}`]);
      out(SHOW);
      return picked.map((p) => p.value);
    } else if (k.name === "escape") {
      frame.draw([`${c.dim("←")} ${c.dim(question)}`]);
      out(SHOW);
      return undefined;
    }
  }
}

export type InputOptions = {
  initial?: string;
  placeholder?: string;
  help?: string;
  secret?: boolean;
  optional?: boolean;
  validate?: (v: string) => string | undefined;
};

/**
 * A line of text; undefined on Esc. A secret shows dots, and Enter on an empty field keeps the value it had (the
 * value is never drawn).
 */
export async function input(question: string, o: InputOptions = {}): Promise<string | undefined> {
  const keeps = !!o.secret && !!o.initial;
  let v = o.secret ? "" : (o.initial ?? "");
  let error = "";
  const frame = new Frame();
  for (;;) {
    const shown = o.secret ? "•".repeat(v.length) : v;
    const ghost = !v ? c.dim(keeps ? tr("(Enter keeps the current value)", "(Entrée garde la valeur actuelle)") : (o.placeholder ?? "")) : "";
    const lines = [`${c.cyan("?")} ${c.bold(question)}${o.optional ? c.dim(` (${tr("optional", "facultatif")})`) : ""}`];
    if (o.help) for (const l of wrap(o.help, width() - 6)) lines.push(`  ${c.dim(l)}`);
    lines.push(`${c.cyan("❯")} ${shown}${ghost}`);
    if (error) lines.push(`  ${c.red(error)}`);
    frame.draw(lines);
    const k = await key();
    if (k.name === "char" || k.name === "space") {
      v += k.ch;
      error = "";
    } else if (k.name === "backspace") v = v.slice(0, -1);
    else if (k.name === "escape") {
      frame.draw([`${c.dim("←")} ${c.dim(question)}`]);
      return undefined;
    } else if (k.name === "enter") {
      const value = (!v && keeps ? o.initial! : v).trim();
      if (!value && !o.optional) {
        error = tr("A value is needed (Esc to go back).", "Une valeur est nécessaire (Esc pour revenir).");
        continue;
      }
      const bad = value ? o.validate?.(value) : undefined;
      if (bad) {
        error = bad;
        continue;
      }
      const echo = o.secret ? (value ? c.dim(keeps && !v ? tr("kept", "gardée") : "••••••") : c.dim("—")) : c.cyan(value || "—");
      frame.draw([`${c.green("✔")} ${c.bold(question)} ${c.dim("·")} ${echo}`]);
      return value;
    }
  }
}

export async function confirm(question: string, initial = true): Promise<boolean | undefined> {
  const yes = tr("Yes", "Oui");
  const no = tr("No", "Non");
  return select(question, [{ label: yes, value: true }, { label: no, value: false }], { initial: initial ? 0 : 1 });
}

/** Waits for a promise with a spinner on one line, then a ✔ or ✖ with the text it returns. */
export async function spin<T>(text: string, work: Promise<T>, done?: (r: T) => string): Promise<T> {
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  let i = 0;
  out(HIDE);
  const timer = setInterval(() => out(`\r\x1b[K  ${c.cyan(frames[i++ % frames.length]!)} ${text}`), 80);
  try {
    const r = await work;
    clearInterval(timer);
    out(`\r\x1b[K  ${c.green("✔")} ${done ? done(r) : text}\n${SHOW}`);
    return r;
  } catch (e) {
    clearInterval(timer);
    out(`\r\x1b[K  ${c.red("✖")} ${text}: ${e instanceof Error ? e.message : String(e)}\n${SHOW}`);
    throw Object.assign(e instanceof Error ? e : new Error(String(e)), { shown: true });
  }
}

// Language of the setup texts: NUO_LANGUAGE (environment, then the gateway's env file), else the terminal's locale
// (ssh forwards LANG from the computer); French or English.
function setupLanguage(): string {
  if (process.env.NUO_LANGUAGE) return process.env.NUO_LANGUAGE;
  try {
    const path = envFilePath();
    const fromFile = existsSync(path) ? parseEnv(readFileSync(path, "utf8")).NUO_LANGUAGE : undefined;
    if (fromFile) return fromFile;
  } catch {
    // An unreadable env file leaves the locale to decide.
  }
  return process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || "";
}
const lang = setupLanguage().toLowerCase();
export const french = /^fr/.test(lang);
export const tr = (en: string, fr: string) => (french ? fr : en);

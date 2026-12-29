// Widgets as a bot writes them, one for each form and place: checked by home-widgets.test.ts, and drawn in the
// simulator to look at them (`bun test/fixtures/widget-gallery.ts` prints what the phone receives).

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HomeWidgets, type RenderedWidget } from "../../src/widgets/service";

const NOW = Date.parse("2026-12-29T10:20:00Z");
const day = (back: number) => new Date(NOW - back * 86_400_000).toISOString().slice(0, 10);

export const GALLERY: Record<string, unknown>[] = [
  {
    title: "Recuperation",
    background: ["#0B1020", "#1B2A4A"],
    tint: "#3BA0FF",
    blocks: [
      { type: "header", text: "Ce matin", symbol: "heart.fill" },
      {
        type: "row",
        blocks: [
          { type: "ring", value: 12.4, total: 21, text: "12,4", color: "#3BA0FF", blocks: [{ value: 78, total: 100, color: "green" }] },
          { type: "column", blocks: [{ type: "metric", label: "VFC", value: "62", unit: "ms", trend: "up", delta: "+4", deltaColor: "green" }, { type: "metric", label: "Sommeil", value: "7h12", trend: "down", delta: "-20 min", deltaColor: "orange" }] },
        ],
      },
    ],
    small: [{ type: "ring", value: 12.4, total: 21, text: "12,4", color: "#3BA0FF", symbol: "bolt.heart.fill", blocks: [{ value: 78, total: 100, color: "green" }] }],
    lock: [{ type: "ring", value: 12.4, total: 21, text: "12,4", label: "Effort", blocks: [{ value: 78, total: 100, label: "Récupération" }] }],
    circle: { type: "ring", value: 78, total: 100, symbol: "heart.fill" },
    inline: { type: "metric", symbol: "heart.fill", label: "Récup", value: "78", unit: "%" },
  },
  {
    title: "Nuit",
    background: ["#120B2E", "#2A1B5A"],
    tint: "#B79CFF",
    blocks: [
      { type: "header", text: "Cette nuit", symbol: "moon.stars.fill" },
      {
        type: "timeline",
        spans: [
          { start: "2026-12-28T22:40Z", end: "2026-12-28T23:30Z", lane: "Léger", color: "#7C8CFF" },
          { start: "2026-12-28T23:30Z", end: "2026-12-29T00:40Z", lane: "Profond", color: "#4B3BFF" },
          { start: "2026-12-29T00:40Z", end: "2026-12-29T01:20Z", lane: "REM", color: "#D67CFF" },
          { start: "2026-12-29T01:20Z", end: "2026-12-29T03:50Z", lane: "Léger", color: "#7C8CFF" },
          { start: "2026-12-29T03:50Z", end: "2026-12-29T04:05Z", lane: "Éveil", color: "#FFB36B" },
          { start: "2026-12-29T04:05Z", end: "2026-12-29T05:55Z", lane: "REM", color: "#D67CFF" },
        ],
      },
    ],
    small: [{ type: "icon", symbol: "moon.stars.fill", size: 36, colors: ["yellow", "purple"] }, { type: "spacer" }, { type: "metric", label: "Sommeil", value: "7h12" }, { type: "text", text: "Une bonne nuit", style: "caption", font: "serif", italic: true }],
    circle: { type: "metric", symbol: "moon.fill", value: "7h12" },
  },
  {
    title: "Budget",
    blocks: [
      { type: "header", text: "Décembre", symbol: "creditcard.fill" },
      { type: "split", kind: "donut", text: "1 840 €", parts: [{ label: "Loyer", value: 900, text: "900 €" }, { label: "Courses", value: 420, text: "420 €" }, { label: "Sorties", value: 310, text: "310 €" }, { label: "Transports", value: 210, text: "210 €" }] },
    ],
    small: [{ type: "metric", label: "Dépensé", value: "1 840", unit: "€" }, { type: "split", parts: [{ label: "Loyer", value: 900 }, { label: "Courses", value: 420 }, { label: "Sorties", value: 310 }] }],
    lock: [{ type: "header", text: "Décembre", symbol: "creditcard.fill" }, { type: "split", parts: [{ label: "Loyer", value: 900 }, { label: "Reste", value: 940 }] }],
  },
  {
    title: "Habitudes",
    tint: "green",
    blocks: [
      { type: "header", text: "Sport", symbol: "figure.run" },
      { type: "heatmap", days: Array.from({ length: 180 }, (_, i) => ({ date: day(i), value: (i * 7) % 5 })) },
    ],
    small: [
      { type: "header", text: "Cette semaine", symbol: "flame.fill", color: "orange" },
      { type: "dots", items: ["L", "M", "M", "J", "V", "S", "D"].map((title, i) => ({ title, done: i < 2 })), color: "orange" },
      { type: "spacer" },
      { type: "dots", label: "Eau", value: 5, total: 8, symbol: "drop.fill", color: "blue" },
    ],
    lock: [{ type: "dots", label: "Eau", value: 5, total: 8, symbol: "drop.fill" }, { type: "chips", items: ["Sport", "Lecture"] }],
  },
  {
    title: "Voiture",
    blocks: [
      {
        type: "row",
        blocks: [
          { type: "gauge", value: 2.3, min: 1, max: 3.5, unit: "bar", label: "Pneus", zones: [{ to: 1.8, color: "red" }, { to: 2.1, color: "orange" }, { to: 2.8, color: "green" }, { to: 3.5, color: "orange" }] },
          { type: "gauge", value: 64, symbol: "fuelpump.fill", text: "64 %", label: "Carburant", color: "blue" },
        ],
      },
      { type: "chips", items: [{ title: "Aucun défaut", symbol: "checkmark", color: "green" }, { title: "Révision en mars", color: "orange" }] },
    ],
    small: [{ type: "gauge", value: 64, symbol: "fuelpump.fill", text: "64 %", label: "Carburant", caption: "430 km" }],
    lock: [{ type: "gauge", value: 64, symbol: "fuelpump.fill", text: "64 %", label: "Carburant", caption: "430 km" }],
    circle: { type: "gauge", value: 2.3, min: 1, max: 3.5, unit: "bar", zones: [{ to: 2, color: "red" }, { to: 3.5, color: "green" }] },
  },
  {
    title: "Montagne",
    background: ["#7EC8F2", "#E9F6FF"],
    tint: "#0B5E8A",
    blocks: [
      {
        type: "row",
        blocks: [
          {
            type: "drawing",
            width: 100,
            height: 70,
            shapes: [
              { kind: "circle", cx: 78, cy: 16, r: 9, fill: "#FFD34D" },
              { kind: "path", d: "M0 70 L28 24 q4 -6 8 0 L56 52 L70 34 q3 -4 6 0 L100 70 Z", fill: "#2F6FA3", fillTo: "#7FB4D6" },
              { kind: "path", d: "M22 34 L28 24 q4 -6 8 0 L42 33 l-5 3 -5 -3 -5 4 Z", fill: "#FFFFFF" },
              { kind: "line", x1: 6, y1: 64, x2: 60, y2: 64, stroke: "#FFFFFF", strokeWidth: 1.5, dash: [3, 3] },
              { kind: "text", x: 50, y: 12, text: "1 850 m", size: 9, weight: "bold", anchor: "middle", fill: "#0B2E44" },
              { kind: "symbol", x: 14, y: 14, symbol: "snowflake", size: 12, fill: "#FFFFFF" },
            ],
          },
          { type: "card", background: "#0B5E8A", blocks: [{ type: "metric", label: "Neige", value: "120", unit: "cm" }, { type: "text", text: "Vent faible, soleil l'après-midi", style: "caption" }] },
        ],
      },
      { type: "chart", kind: "range", points: [["L", -6, 1], ["M", -8, -1], ["M", -5, 3], ["J", -3, 4], ["V", -4, 2]].map(([x, low, y]) => ({ x, low, y })), goal: 0, axis: true },
    ],
    small: [{ type: "drawing", shapes: [{ kind: "arc", cx: 50, cy: 50, r: 42, from: -130, to: 130, stroke: "#FFFFFF", strokeWidth: 6, opacity: 0.6 }, { kind: "arc", cx: 50, cy: 50, r: 42, from: -130, to: 20, stroke: "#0B5E8A", strokeWidth: 6 }, { kind: "symbol", x: 50, y: 42, symbol: "cloud.snow.fill", size: 26, fill: "#0B5E8A" }, { kind: "text", x: 50, y: 74, text: "-4°", size: 20, weight: "bold", anchor: "middle", fill: "#0B2E44" }] }],
    circle: { type: "drawing", shapes: [{ kind: "path", d: "M5 80 L40 25 L58 52 L70 38 L95 80 Z" }, { kind: "circle", cx: 76, cy: 20, r: 9 }] },
  },
  {
    title: "Journee",
    blocks: [
      { type: "timeline", label: "Aujourd'hui", from: "08:00", to: "20:00", spans: [{ start: "2026-12-29T08:30Z", end: "2026-12-29T09:30Z", label: "Point produit", color: "blue" }, { start: "2026-12-29T11:30Z", end: "2026-12-29T13:00Z", label: "Déjeuner", color: "green" }, { start: "2026-12-29T15:00Z", end: "2026-12-29T17:00Z", label: "Revue", color: "purple" }] },
      { type: "list", items: [{ title: "Appeler le garage", reminder: "demo-1", subtitle: "14:00" }, { title: "Acheter du pain", reminder: "demo-2", done: true }] },
      { type: "countdown", from: "2026-12-20T10:00Z", to: "2027-01-02T10:00Z", format: "bar", label: "Vacances" },
    ],
    small: [{ type: "countdown", from: "2026-12-29T08:00Z", to: "2027-01-02T10:00Z", format: "ring", label: "Vacances" }],
    large: [
      { type: "text", text: "Mardi 29", size: 34, font: "serif", weight: "black" },
      { type: "timeline", from: "08:00", to: "20:00", spans: [{ start: "2026-12-29T08:30Z", end: "2026-12-29T09:30Z", label: "Point", color: "blue" }, { start: "2026-12-29T15:00Z", end: "2026-12-29T17:00Z", label: "Revue", color: "purple" }] },
      { type: "row", blocks: [{ type: "card", blocks: [{ type: "ring", value: 6200, total: 8000, text: "6 200", label: "Pas" }] }, { type: "card", blocks: [{ type: "gauge", value: 40, label: "Énergie", zones: [{ to: 30, color: "red" }, { to: 60, color: "yellow" }, { to: 100, color: "green" }] }] }] },
      { type: "chart", kind: "line", label: "Poids", points: [81.2, 81, 80.6, 80.9, 80.4].map((y, i) => ({ x: `S${i + 1}`, y })), axis: true },
      { type: "list", items: [{ title: "Appeler le garage", reminder: "demo-1" }, { title: "Acheter du pain", reminder: "demo-2" }] },
    ],
    circle: { type: "countdown", to: "2027-01-02T10:00Z", format: "relative" },
    inline: { type: "text", text: "Revue à 16 h", symbol: "calendar" },
  },
];

/** What the phone gets for each of them. */
export async function renderGallery(): Promise<RenderedWidget[]> {
  const dir = mkdtempSync(join(tmpdir(), "nuo-gallery-"));
  try {
    const widgets = new HomeWidgets(join(dir, "home-widgets.json"), { query: async () => ({ error: "no data here" }) as never, now: () => NOW, parseAt: (s) => new Date(`${s.length === 16 ? `${s}:00` : s}+01:00`).toISOString() });
    return await Promise.all(GALLERY.map((w) => widgets.render(widgets.save("demo", w).widget.id)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) console.log(JSON.stringify(await renderGallery(), null, 1));

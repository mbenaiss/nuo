import { expect, test } from "bun:test";
import type { ServerEvent } from "../src/protocol";
import { DeltaGate } from "../src/runner/delta-gate";

const text = (t: string, conversationId = "voyage", messageId = "m1"): ServerEvent => ({ type: "message.delta", conversationId, messageId, text: t });
const thought = (t: string): ServerEvent => ({ type: "thought.delta", conversationId: "voyage", messageId: "m1", text: t });
const tool: ServerEvent = { type: "tool.start", conversationId: "voyage", messageId: "m1", toolCallId: "t1", title: "hotel_search" };
const end: ServerEvent = { type: "message.end", conversationId: "voyage", messageId: "m1", durationMs: 1, steps: 0, stopReason: "end_turn" };

function gate(windowMs = 20) {
  const sent: ServerEvent[] = [];
  return { sent, gate: new DeltaGate((e) => sent.push(e), windowMs), said: () => sent.map((e) => ("text" in e ? e.text : e.type)) };
}

test("the first piece goes out at once, the next ones joined", async () => {
  const g = gate();
  for (const t of ["Le ", "vol ", "part ", "à 9h42"]) g.gate.push(text(t));
  expect(g.said()).toEqual(["Le "]);
  await Bun.sleep(40);
  expect(g.said()).toEqual(["Le ", "vol part à 9h42"]);
});

test("a steady stream keeps coming, and nothing is left held", async () => {
  const g = gate(10);
  for (let i = 0; i < 30; i++) {
    g.gate.push(text(`${i} `));
    await Bun.sleep(2);
  }
  expect(g.sent.length).toBeGreaterThan(2);
  expect(g.sent.length).toBeLessThan(20);
  await Bun.sleep(30);
  expect(g.said().join("")).toBe(Array.from({ length: 30 }, (_, i) => `${i} `).join(""));
});

test("another event never overtakes the text written before it", () => {
  const g = gate();
  g.gate.push(text("Je cherche"));
  g.gate.push(text(" un hôtel"));
  g.gate.push(tool);
  g.gate.push(text("Trouvé"));
  g.gate.push(text("."));
  g.gate.push(end);
  expect(g.said()).toEqual(["Je cherche", " un hôtel", "tool.start", "Trouvé", ".", "message.end"]);
});

test("thoughts and answer are never mixed", () => {
  const g = gate();
  g.gate.push(thought("Lisbonne"));
  g.gate.push(thought(" ou Porto"));
  g.gate.push(text("Lisbonne."));
  g.gate.push(end);
  expect(g.sent.map((e) => [e.type, "text" in e ? e.text : ""])).toEqual([
    ["thought.delta", "Lisbonne"],
    ["thought.delta", " ou Porto"],
    ["message.delta", "Lisbonne."],
    ["message.end", ""],
  ]);
});

test("one conversation does not hold back another, nor an event of no conversation", () => {
  const g = gate();
  g.gate.push(text("a"));
  g.gate.push(text("b"));
  g.gate.push(text("autre", "budget", "m2"));
  g.gate.push({ type: "notification", title: "Rappel", body: "Dîner Julie" } as ServerEvent);
  expect(g.said()).toEqual(["a", "autre", "notification"]);
});

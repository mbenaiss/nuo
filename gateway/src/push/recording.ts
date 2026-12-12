import type { Hub } from "../runner/hub";
import type { Device, Store } from "../store/store";
import type { Pusher, PushPayload } from "./apns";

const DEDUP_WINDOW_MS = 10_000;

/**
 * Keeps every alert pushed to the devices in the profile's alert history, then pushes it. `send` runs once per
 * device with the same payload, so one alert is recorded once.
 */
export function recordingPusher(inner: Pusher, store: Store, hub: Hub, o: { windowMs?: number; now?: () => number } = {}): Pusher {
  const windowMs = o.windowMs ?? DEDUP_WINDOW_MS;
  const clock = o.now ?? Date.now;
  const recent = new Map<string, { at: number; alertId?: string }>();

  /** The id of the alert kept for `p`: the same for every device. */
  const record = (p: PushPayload): string | undefined => {
    // A chat answer already sits in its conversation.
    if (p.messageId && p.destination.kind === "conversation") return undefined;
    const at = clock();
    for (const [key, seen] of recent) if (at - seen.at >= windowMs) recent.delete(key);
    const key = JSON.stringify([p.title, p.body, p.destination, p.category ?? null, p.messageId ?? null]);
    const seen = recent.get(key);
    if (seen) return seen.alertId;
    try {
      const alert = store.addAlert({ title: p.title, body: p.body, botId: p.botId, destination: p.destination });
      recent.set(key, { at, alertId: alert.id });
      hub.broadcast({ type: "alert", alert });
      return alert.id;
    } catch (e) {
      recent.set(key, { at });
      console.warn(`[push] alert history: ${(e as Error)?.message ?? e}`);
      return undefined;
    }
  };

  return {
    send(device: Device, payload: PushPayload) {
      const alertId = record(payload);
      // The tap of an alert that leads to no conversation opens it in one (POST /api/alerts/:id/conversation).
      const unlinked = payload.destination.kind === "home" || payload.destination.kind === "bot";
      return inner.send(device, alertId && unlinked ? { ...payload, alertId } : payload);
    },
    sendLiveActivity: (target, payload) => inner.sendLiveActivity(target, payload),
    sendBackground: (device, data) => inner.sendBackground(device, data),
    close: () => inner.close(),
  };
}

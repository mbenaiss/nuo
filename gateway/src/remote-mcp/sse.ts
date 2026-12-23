/** The last `data:` payload of a server-sent-events answer, which is where the JSON-RPC response is. */
export function eventData(body: string): string {
  const lines = body.split(/\r?\n/).filter((line) => line.startsWith("data:"));
  return lines.length ? lines[lines.length - 1]!.slice(5).trim() : "";
}

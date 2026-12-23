/** Reaching a tool server that listens on HTTP: shared by the bridge (scripts/mcp-http.ts) and the 3D workshop. */

/** Where the request really goes, and what has to travel with it for the server to recognise itself. */
export function endpoint(target: string, address?: string) {
  if (!address) return { url: target, extra: { headers: {} as Record<string, string>, init: {} } };
  const asked = new URL(target);
  const name = asked.hostname;
  asked.hostname = address;
  return {
    url: asked.toString(),
    extra: { headers: { host: name }, init: { tls: { serverName: name } } },
  };
}

export function tokenFromEnvironment(env: Record<string, string | undefined>): string | undefined {
  if (env.MCP_TOKEN) return env.MCP_TOKEN;
  const named = env.MCP_TOKEN_VAR;
  return named ? env[named] : undefined;
}

/**
 * Outside services a bot reads through their own MCP server, on the internet, where the user signs in with OAuth.
 * The address is a key of the gateway's env file (Connecteurs); the sign-in belongs to a profile (service.ts).
 */
export interface RemoteServiceDef {
  /** The connector's id, the tool server's id on a bot, and the name in the tools' (`mcp__<id>__…`). */
  id: string;
  name: string;
  /** For the bot editor's list of tool servers. */
  description: string;
  urlKey: string;
  /** Where its MCP endpoint is when the user gave the address of the site alone. */
  path: string;
  /** The tools the bot editor lists; what a bot may really call is what the server declares read only (service.ts). */
  tools: string[];
  /** What the access token itself says of what it opens, to name it in the apps. */
  scopeOf?: (token: string) => string | undefined;
  /** Said to the agent before the server's own instructions. */
  note: string;
}

export const REMOTE_SERVICES: RemoteServiceDef[] = [
  {
    id: "vigie",
    name: "Vigie",
    description: "Product analytics: reports, funnels, retention, users and dashboards (read only)",
    urlKey: "NUO_VIGIE_URL",
    path: "/mcp",
    tools: [
      "list_events",
      "list_properties",
      "list_property_values",
      "list_lexicon",
      "list_cohorts",
      "count_cohort",
      "run_insights",
      "run_funnels",
      "run_retention",
      "run_flows",
      "query_users",
      "get_user_profile",
      "get_user_activity",
      "list_dashboards",
      "get_dashboard",
      "run_dashboard_card",
    ],
    // `vigie_mcp_<project>_<connection>_<secret>`: a connection opens one project.
    scopeOf: (token) => /^vigie_mcp_(\d+)_/.exec(token)?.[1],
    note: "Here Vigie is read only, whatever the person's role: the tools that create, change, share or delete dashboards are left out on purpose. Asked for such a change, say it is done in Vigie itself. A project that recorded no event yet answers empty: say so instead of a zero.",
  },
];

export const remoteServiceById = (id: string) => REMOTE_SERVICES.find((s) => s.id === id);

/** The MCP endpoint behind the address the user typed; undefined when there is none, or none that can be used. */
export function endpointOf(def: RemoteServiceDef, env: Record<string, string | undefined>): string | undefined {
  const raw = env[def.urlKey]?.trim();
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    if (u.pathname.replace(/\/+$/, "") === "") u.pathname = def.path;
    u.search = u.hash = "";
    return u.toString();
  } catch {
    return undefined;
  }
}

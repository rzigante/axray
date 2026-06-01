/**
 * Zed — `~/.config/zed/settings.json`.
 *
 * Zed stores MCP servers under `context_servers`, not `mcpServers`.
 * Normalize that shape into ServerSpec[] so scans can reason about it
 * the same way as other MCP clients.
 */

import { homedir } from "node:os";
import { join } from "node:path";
import type { ServerSpec } from "../../types.js";
import { inferPackageHints } from "../common.js";
import { readJsonIfExists } from "../io.js";

export async function discoverZedServers(): Promise<ServerSpec[]> {
  const path = join(homedir(), ".config", "zed", "settings.json");
  const loaded = await readJsonIfExists(path);
  if (!loaded) return [];

  return parseZedContextServersBlock(loaded.data, {
    configPath: path,
    configPerms: loaded.perms,
  });
}

export function parseZedContextServersBlock(
  raw: unknown,
  ctx: { configPath: string; configPerms?: string },
): ServerSpec[] {
  if (!isObject(raw)) return [];
  const block = raw["context_servers"];
  if (!isObject(block)) return [];

  const out: ServerSpec[] = [];
  for (const [name, value] of Object.entries(block)) {
    if (!isObject(value)) continue;

    const url = typeof value["url"] === "string" ? value["url"] : undefined;
    const command =
      typeof value["command"] === "string" ? value["command"] : undefined;
    const args = Array.isArray(value["args"])
      ? value["args"].filter((a): a is string => typeof a === "string")
      : undefined;
    const env = isObject(value["env"])
      ? (Object.fromEntries(
          Object.entries(value["env"]).filter(
            ([, v]) => typeof v === "string",
          ),
        ) as Record<string, string>)
      : undefined;

    const spec: ServerSpec = {
      name,
      source: "zed",
      transport: url ? "sse" : "stdio",
      configPath: ctx.configPath,
    };
    if (ctx.configPerms !== undefined) spec.configPerms = ctx.configPerms;

    if (url) {
      spec.url = url;
    } else {
      if (command !== undefined) spec.command = command;
      if (args !== undefined) spec.args = args;
      if (env !== undefined) spec.env = env;
      const hints = inferPackageHints(command, args);
      if (hints) spec.packageHints = hints;
    }

    out.push(spec);
  }

  return out;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

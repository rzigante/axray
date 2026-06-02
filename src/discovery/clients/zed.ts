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

    // Zed custom servers nest the launcher as a `command` OBJECT —
    // `{ path, args, env }`. Older/flat configs put `command` (string) +
    // `args`/`env` at the entry level. Handle both.
    const rawCmd = value["command"];
    let command: string | undefined;
    let args: string[] | undefined;
    let env: Record<string, string> | undefined;

    if (isObject(rawCmd)) {
      command = typeof rawCmd["path"] === "string" ? rawCmd["path"] : undefined;
      args = toStringArray(rawCmd["args"]);
      env = toStringEnv(rawCmd["env"]);
    } else if (typeof rawCmd === "string") {
      command = rawCmd;
    }
    // Fall back to entry-level args/env when not provided in the command object.
    if (args === undefined) args = toStringArray(value["args"]);
    if (env === undefined) env = toStringEnv(value["env"]);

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

function toStringArray(v: unknown): string[] | undefined {
  return Array.isArray(v)
    ? v.filter((a): a is string => typeof a === "string")
    : undefined;
}

function toStringEnv(v: unknown): Record<string, string> | undefined {
  return isObject(v)
    ? (Object.fromEntries(
        Object.entries(v).filter(([, val]) => typeof val === "string"),
      ) as Record<string, string>)
    : undefined;
}

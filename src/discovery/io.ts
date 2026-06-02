/**
 * Filesystem helpers used by the discovery clients.
 *
 * Pure I/O + best-effort: every function returns undefined on error rather
 * than throwing, because a missing config is a normal outcome, not an
 * exceptional one.
 */

import { readFile, stat } from "node:fs/promises";
import { dirname, join, parse } from "node:path";

export interface LoadedJson {
  data: unknown;
  /** File mode in octal string (e.g. "644"). */
  perms: string;
}

/**
 * Read + parse a JSON file, tolerating JSONC (comments + trailing commas).
 * Returns undefined if missing or unparseable. JSONC is a superset of JSON, so
 * strict JSON files are unaffected — this is required for clients like Zed and
 * VS Code whose config files ship with comments by default.
 */
export async function readJsonIfExists(
  path: string,
): Promise<LoadedJson | undefined> {
  let text: string;
  let perms: string;
  try {
    const [t, st] = await Promise.all([readFile(path, "utf8"), stat(path)]);
    text = t;
    perms = (st.mode & 0o777).toString(8).padStart(3, "0");
  } catch {
    return undefined;
  }
  try {
    return { data: JSON.parse(stripJsonc(text)) as unknown, perms };
  } catch {
    return undefined;
  }
}

/**
 * Strip `//` and `/* *​/` comments and trailing commas from JSONC, leaving
 * valid JSON. String-aware: comment markers, commas, and braces *inside* string
 * literals (e.g. URLs like `https://…`) are preserved. No dependency — we keep
 * the read-only scanner's footprint small.
 */
export function stripJsonc(input: string): string {
  // Pass 1 — remove comments, ignoring anything inside a string.
  let s = "";
  let inStr = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    const next = input[i + 1];
    if (inStr) {
      s += c;
      if (c === "\\") {
        s += next ?? "";
        i++;
      } else if (c === '"') {
        inStr = false;
      }
      continue;
    }
    if (c === '"') {
      inStr = true;
      s += c;
    } else if (c === "/" && next === "/") {
      i += 2;
      while (i < input.length && input[i] !== "\n") i++;
    } else if (c === "/" && next === "*") {
      i += 2;
      while (i < input.length && !(input[i] === "*" && input[i + 1] === "/")) i++;
      i++; // skip the closing '/'
    } else {
      s += c;
    }
  }
  // Pass 2 — drop trailing commas before } or ], again string-aware.
  let out = "";
  inStr = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      out += c;
      if (c === "\\") {
        out += s[i + 1] ?? "";
        i++;
      } else if (c === '"') {
        inStr = false;
      }
      continue;
    }
    if (c === '"') {
      inStr = true;
      out += c;
    } else if (c === ",") {
      let j = i + 1;
      while (j < s.length && /\s/.test(s[j]!)) j++;
      if (s[j] === "}" || s[j] === "]") continue; // trailing comma → drop
      out += c;
    } else {
      out += c;
    }
  }
  return out;
}

/**
 * Walk up from `start` looking for a file at the relative path. Returns the
 * first matching absolute path, or undefined.
 */
export async function findUp(
  start: string,
  fileRel: string,
): Promise<string | undefined> {
  let dir = start;
  const root = parse(start).root;
  // Guard against runaway loops on broken paths.
  for (let i = 0; i < 64; i++) {
    const candidate = join(dir, fileRel);
    try {
      await stat(candidate);
      return candidate;
    } catch {
      // not here; walk up
    }
    if (dir === root) return undefined;
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
  return undefined;
}

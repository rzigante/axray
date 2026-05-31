/**
 * Cross-platform resolution of per-application configuration roots.
 *
 * Every adapter that needs an app's config directory goes through this
 * one helper, so the OS matrix lives in a single place and a new OS is
 * added once rather than in every adapter.
 *
 *   macOS:   ~/Library/Application Support/<name>
 *   Linux:   $XDG_CONFIG_HOME/<name>   (falls back to ~/.config/<name>)
 *   Windows: %APPDATA%\<name>          (Roaming; falls back to
 *            ~/AppData/Roaming/<name> when the env var is absent)
 *
 * Returns undefined on an unsupported platform so callers can skip a
 * client cleanly rather than fabricate a path.
 */

import { homedir, platform } from "node:os";
import { join } from "node:path";

export function appConfigDir(name: string): string | undefined {
  const home = homedir();
  switch (platform()) {
    case "darwin":
      return join(home, "Library", "Application Support", name);
    case "linux": {
      const xdg = process.env.XDG_CONFIG_HOME;
      const base = xdg && xdg.trim() !== "" ? xdg : join(home, ".config");
      return join(base, name);
    }
    case "win32": {
      const appData = process.env.APPDATA;
      const base =
        appData && appData.trim() !== ""
          ? appData
          : join(home, "AppData", "Roaming");
      return join(base, name);
    }
    default:
      return undefined;
  }
}

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseZedContextServersBlock } from "../src/discovery/clients/zed.ts";

describe("Zed MCP discovery", () => {
  it("parses context_servers from settings.json", () => {
    const out = parseZedContextServersBlock(
      {
        context_servers: {
          filesystem: {
            command: "npx",
            args: ["-y", "@modelcontextprotocol/server-filesystem", "/repo"],
            env: { FOO: "bar", NUMERIC: 123 },
          },
          remote: {
            url: "https://example.com/mcp",
          },
        },
      },
      {
        configPath: "/home/me/.config/zed/settings.json",
        configPerms: "600",
      },
    );

    assert.equal(out.length, 2);

    assert.equal(out[0]!.name, "filesystem");
    assert.equal(out[0]!.source, "zed");
    assert.equal(out[0]!.transport, "stdio");
    assert.equal(out[0]!.command, "npx");
    assert.deepEqual(out[0]!.args, [
      "-y",
      "@modelcontextprotocol/server-filesystem",
      "/repo",
    ]);
    assert.deepEqual(out[0]!.env, { FOO: "bar" });
    assert.equal(
      out[0]!.packageHints?.npm,
      "@modelcontextprotocol/server-filesystem",
    );
    assert.equal(out[0]!.configPath, "/home/me/.config/zed/settings.json");
    assert.equal(out[0]!.configPerms, "600");

    assert.equal(out[1]!.name, "remote");
    assert.equal(out[1]!.source, "zed");
    assert.equal(out[1]!.transport, "sse");
    assert.equal(out[1]!.url, "https://example.com/mcp");
  });

  it("returns empty for missing or invalid context_servers", () => {
    assert.deepEqual(
      parseZedContextServersBlock({}, { configPath: "/tmp/settings.json" }),
      [],
    );
    assert.deepEqual(
      parseZedContextServersBlock(
        { context_servers: [] },
        { configPath: "/tmp/settings.json" },
      ),
      [],
    );
  });
});

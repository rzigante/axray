import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { stripJsonc } from "../src/discovery/io.ts";

describe("stripJsonc", () => {
  it("strips line and block comments and trailing commas", () => {
    const jsonc = `{
      // a line comment
      "context_servers": {
        "fs": { "command": "npx", "args": ["-y", "x"], }, /* trailing */
      },
    }`;
    assert.deepEqual(JSON.parse(stripJsonc(jsonc)), {
      context_servers: { fs: { command: "npx", args: ["-y", "x"] } },
    });
  });

  it("preserves // and commas inside strings (e.g. URLs)", () => {
    const jsonc = `{ "url": "https://example.com/mcp?a=1,2" }`;
    assert.deepEqual(JSON.parse(stripJsonc(jsonc)), {
      url: "https://example.com/mcp?a=1,2",
    });
  });

  it("leaves strict JSON unchanged in meaning", () => {
    const json = `{"a":1,"b":["x","y"]}`;
    assert.deepEqual(JSON.parse(stripJsonc(json)), { a: 1, b: ["x", "y"] });
  });
});

# Security policy

## What ax-ray is

`ax-ray` is a read-only scanner for MCP servers and agent-client
configurations. By design it inspects sensitive areas of a developer's
machine — that is its entire function. The behaviors below are
intentional and bounded:

- **Reads configuration files** across well-known locations (Claude
  Desktop, Cursor, Claude Code, Cline, Continue). Every path it reads is
  enumerated in [`src/discovery/path-map.ts`](./src/discovery/path-map.ts).
  It never walks arbitrary app-state directories (Cookies, IndexedDB,
  telemetry).
- **Spawns MCP servers** under `--connect`, calling `tools/list` only —
  never `tools/call` — under a 15-second per-server timeout, to read live
  tool descriptions and input schemas.
- **Makes outbound network calls** to `registry.npmjs.org` for enrichment
  data and (under `--connect`) to the remote MCP endpoints already present
  in the user's own configuration.

What it never does:

- Never calls `tools/call`.
- Never writes, modifies, or deletes any file or configuration.
- Never sends telemetry. There is no analytics, no phone-home.
- Never makes LLM calls. The scoring is deterministic and re-derivable.

These properties are documented in the README "Trust posture" section and
in SPEC.md.

## On automated "AI-detected malware" flags

Heuristic and LLM-based supply-chain scanners may flag ax-ray because its
behavior profile — reading config files, spawning processes, calling the
network — pattern-matches against malware. This is a false positive: those
are the documented, intended functions of a security scanner.

Two ways to verify independently rather than trusting this claim:

- **Provenance attestation.** This package is published from CI with npm
  provenance (Sigstore). The published tarball is verifiable byte-for-byte
  against the exact source commit and GitHub Actions workflow run on
  github.com/hn-research/axray.
- **The source is small and open.** The full list of paths read is one
  file; the network calls are grep-able; there are no obfuscated blobs.

## Reporting a vulnerability

If you find a genuine security issue in ax-ray itself, please open a
report at https://github.com/hn-research/axray/security/advisories/new
(GitHub private vulnerability reporting) rather than a public issue. We
aim to acknowledge within 72 hours.

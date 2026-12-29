# MEMORY.md — fzf-mcp (current state)

Point-in-time state. Pairs with `AGENTS.md` (how to operate) and `TODO.md` (open work).
**Last updated:** 2026-12-28

## What it is

`@danielsimonjr/fzf-mcp` v2.1.0 — MCP server wrapping `fzf` (+ `findstr`/`grep` for content
search). Tools: `fuzzy_search_files`, `fuzzy_search_content`, `fuzzy_filter`.

**Stack:** TypeScript on Bun · MCP SDK v2 (`@modelcontextprotocol/core` + `server`; wire
protocol unchanged) · CommonJS output. Source `src/index.ts` compiles with `bun run build`
(tsc) to `dist/`; `bun run bundle` (esbuild) writes the committed `plugin/bundle/index.cjs`
that the plugin launches. CI rebuilds the bundle and fails on any byte difference. Latest
tag: v2.1.0.

## Recent changes (2026-07-22)

- **`546f3b6` fix(security):** `getFzfPath()` → `resolveFzfPath()`. Was falling back to
  a bare `return 'fzf'` and returning `FZF_PATH` verbatim; on Windows `spawn("fzf")`
  searches the CWD first (binary planting / search-path hijack). Now: reject non-absolute
  `FZF_PATH`, probe known absolute locations, throw instead of a bare name; lazy
  resolution so import never throws. Mirrored in the committed bundle. New
  `tests/test_fzf_path_resolution.js` (runs against both `dist/` and the bundle).
- **`4b96602` fix:** `extractArchive` (`src/install-fzf.ts`) now uses absolute
  `%SystemRoot%\System32\tar.exe` (bsdtar) instead of PowerShell `Expand-Archive`, whose
  `Microsoft.PowerShell.Archive` module fails to load on some hosts
  (`CouldNotAutoloadMatchingModule`) — that was the lone red test. Full suite green 17/17.
- **Repo hygiene:** added `.gitattributes` (LF), `.mcp.json.example`, untracked
  `.mcp.json`, added `AGENTS.md`/`MEMORY.md`/`TODO.md`.

## Security posture

- **Content-search injection: FIXED** (1.1.2, `d8c81e5`). `buildContentSearchCommand` +
  `runSearchCommand` use `spawn(cmd, args, {shell:false})` with argv arrays. Pinned by
  `tests/test_content_search_injection.js`. Do not revert to `exec`.
- **fzf binary path: FIXED** (see above) — absolute-only.
- **`findstr` path: FIXED** (`fc48e5c`) — content search resolves `findstr` to
  `%SystemRoot%\System32\findstr.exe`; Unix `grep` left bare (`execvp` ignores the CWD).
- **Dependabot #29: FIXED** (`cd0129b`) — npm `override` forces `@hono/node-server`
  to `>=2.0.5` (→ 2.0.11); it's transitive via the SDK and unused (stdio-only), but the
  alert is cleared.

## Runtime gotcha (maintainer's machine)

The MCP that runs is the plugin cache copy at
`~/.claude/plugins/cache/local-marketplace/fzf-mcp/<version>/`. Repo commits do not change
it until the marketplace entry is updated and the plugin is reinstalled (see `AGENTS.md`).
As of 2026-12-28 that cache holds 2.1.0, and its `bundle/index.cjs` and
`skills/fzf/SKILL.md` are byte-identical to the repo (`cmp`, 2026-12-28), so the only open
question is the module held in memory by the running process: restart Claude Code after a
bundle change. The older `%USERPROFILE%\servers\src\fzf-mcp\index.js` copy this note once
described no longer exists (path checked 2026-12-28).

## Environment facts

- Build: `bun run build` (tsc → `dist/`) and `bun run bundle` (esbuild →
  `plugin/bundle/index.cjs`). CI fails a stale committed bundle; there is no hand sync.
- Tests: `bun run test` — build, bundle, then `node --test tests/*.js` (5 files).
- `main` branch protection: build matrix `[ubuntu-latest, windows-latest]`.
- Dependabot alert #29 is cleared by the `@hono/node-server` override (`cd0129b`).
- The plugin installs from `plugin/` (manifest, `.mcp.json`, `bundle/`, `skills/`); the
  repo root keeps the development manifests.

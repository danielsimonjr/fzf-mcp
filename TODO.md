# TODO.md — fzf-mcp

Open work and recently-done, for continuity. Pairs with `AGENTS.md` / `MEMORY.md`.
**Last updated:** 2026-12-28

## Open

- [ ] **Restart Claude Code so the loaded MCP module matches `main`.** Revised 2026-12-28:
      the `%USERPROFILE%\servers\src\fzf-mcp\index.js` copy this item once named no longer
      exists (path checked 2026-12-28). The server that runs is the plugin cache copy
      `~/.claude/plugins/cache/local-marketplace/fzf-mcp/2.1.0/`; its `bundle/index.cjs`
      and `skills/fzf/SKILL.md` are byte-identical to the repo (`cmp`, 2026-12-28), so the
      only open question is the module held in memory by the running process — restart
      Claude Code to settle it. Re-check after any future `bun run bundle` plus a
      marketplace update.

## Done (2026-12)

- [x] **Documentation sweep (2026-12-28).** Archived the completed companion-skill plan and
      spec to `docs/archive/`, added the `docs/README.md` index and `scripts/README.md`, and
      corrected stale paths, commands and versions in `README.md`, `AGENTS.md`, `MEMORY.md`
      and `plugin/skills/fzf/SKILL.md`. Verified against `git log`, `package.json`, `src/`
      and the plugin cache; left uncommitted on branch `docs/sweep-2026-12-28` as the sweep
      instructions require. No `CHANGELOG.md` entry (instructed).

- [x] ~~**The `Publish` workflow fails on every version tag.**~~ (done, #39 / `0e2a8ae`) The repository has no `NPM` secret
      and releases are published by hand. The first step of `.github/workflows/publish.yml` exits 1
      when the secret is empty, so the first tag after `v2.1.0` would end red. Make the workflow end
      green with a notice that says the package is published by hand. It must still check the tag
      against `package.json`, install, type-check, build and test the package, and look up the
      version on npm. It must publish as before when the secret is set. A manual run with a tag name
      must check the release and never publish. Done: without the secret the workflow ends green with the
      notice "Published by hand"; it checks the tag, install, type check, build, tests and package
      files, and waits for the version on npm (`scripts/check-npm-registry.mjs`). A manual run checks a
      tag name and never publishes.
- [x] ~~**`sbom.json` describes version 1.1.2; `package.json` says 2.1.0.**~~ (done, #40 / `b85a6df`) No script, workflow or
      document writes or reads the file. Regenerate it, and add a gate that fails when the file and
      `package.json` name different versions. The `Publish` fix did not touch the file. Done: `bun run sbom` writes the file (2.1.0, 9 components),
      `bun run check:sbom` checks it, and the `CI` and `Publish` workflows run the check.
- [x] ~~**Add a real build step.**~~ (done, `e74d710`) The bundle had no reproducible build:
      `bundle/index.cjs` was hand-synced to `index.js`, so nothing could tell whether the two
      had drifted. Now `bun run build` compiles `src/*.ts` to `dist/`, `bun run bundle`
      rebuilds the committed `plugin/bundle/index.cjs` with esbuild, and CI rebuilds it and
      fails on any byte difference (`.github/workflows/ci.yml`, "Committed bundle matches src/").

## Done (2026-07-22)

- [x] Security: `resolveFzfPath()` — absolute-only, no bare `'fzf'`, lazy (`546f3b6`).
- [x] `extractArchive` → absolute System32 bsdtar; suite green 17/17 (`4b96602`).
- [x] Added `tests/test_fzf_path_resolution.js` (both index.js + bundle).
- [x] Repo hygiene: `.gitattributes`, `.mcp.json.example`, untracked `.mcp.json`,
      `AGENTS.md` / `MEMORY.md` / `TODO.md`.
- [x] Harden `findstr` to an absolute System32 path in content search (`fc48e5c`).
- [x] Dependabot #29 — override `@hono/node-server` to `>=2.0.5` (→ 2.0.11) (`cd0129b`).
- [x] Merged PR #18 (setup-node bump), deleted its branch.
- [x] Re-synced `servers\src\fzf-mcp\index.js` to match `main` (2026-07-22).

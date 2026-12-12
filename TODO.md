# TODO.md — fzf-mcp

Open work and recently-done, for continuity. Pairs with `AGENTS.md` / `MEMORY.md`.
**Last updated:** 2026-07-22

## Open

- [x] **The `Publish` workflow fails on every version tag.** The repository has no `NPM` secret
      and releases are published by hand. The first step of `.github/workflows/publish.yml` exits 1
      when the secret is empty, so the first tag after `v2.1.0` would end red. Make the workflow end
      green with a notice that says the package is published by hand. It must still check the tag
      against `package.json`, install, type-check, build and test the package, and look up the
      version on npm. It must publish as before when the secret is set. A manual run with a tag name
      must check the release and never publish. Done: without the secret the workflow ends green with the
      notice "Published by hand"; it checks the tag, install, type check, build, tests and package
      files, and waits for the version on npm (`scripts/check-npm-registry.mjs`). A manual run checks a
      tag name and never publishes.
- [x] **`sbom.json` describes version 1.1.2; `package.json` says 2.1.0.** No script, workflow or
      document writes or reads the file. Regenerate it, and add a gate that fails when the file and
      `package.json` name different versions. The `Publish` fix did not touch the file. Done: `bun run sbom` writes the file (2.1.0, 9 components),
      `bun run check:sbom` checks it, and the `CI` and `Publish` workflows run the check.
- [ ] **Restart Claude Code** to load the re-synced `servers\src` copy into the running
      MCP. `%USERPROFILE%\servers\src\fzf-mcp\index.js` matches `main` as of 2026-07-22;
      a restart activates it. Re-sync it again after any future `index.js` change.
- [ ] **Add a real build step.** With no bundler, `bundle/index.cjs` is hand-synced to
      `index.js` (parity-drift risk; the resolver + injection tests now run against both
      to compensate). A `scripts.build` would regenerate it — verify the banner/shims
      match first.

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

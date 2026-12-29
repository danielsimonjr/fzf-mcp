# AGENTS.md — fzf-mcp

How to operate on this repo without breaking it. Read this **and** `MEMORY.md` before
making changes. Pairs with `TODO.md` (open work).

## What this is

MCP server (`@danielsimonjr/fzf-mcp`, TypeScript compiled to CommonJS, Windows-primary)
that wraps the `fzf` fuzzy finder plus `findstr`/`grep` for content search. Tools:
`fuzzy_search_files`, `fuzzy_search_content`, `fuzzy_filter`. `scripts/postinstall.mjs`
(postinstall) runs the compiled `dist/install-fzf.js` — source `src/install-fzf.ts` — to
download the `fzf` binary beside it; the installed plugin instead runs the committed
`plugin/bundle/bin/fzf.exe`.

## The things that bite

1. **The plugin is `plugin/`, not the repo root.** The marketplace installs only
   `plugin/` (a `git-subdir` source). That directory holds `.claude-plugin/plugin.json`,
   `.mcp.json`, `bundle/` and `skills/`, and no `package.json` or lockfile. Claude Code
   therefore runs no `npm ci`/`bun install` and the install has no `node_modules`.
   - `src/*.ts` is the source; `bun run bundle` writes `plugin/bundle/index.cjs`.
     Commit the rebuilt bundle; CI fails when the committed bundle is stale.
   - The bundle requires Node built-ins only. Keep it so: a runtime dependency that
     esbuild cannot inline breaks the installed plugin.
   - Change the version in `package.json`, `plugin/.claude-plugin/plugin.json`, the
     server version in `src/index.ts`, and the marketplace entry together.

2. **The running server is the plugin cache copy**
   (`~/.claude/plugins/cache/local-marketplace/fzf-mcp/<version>/`). Repo commits do not
   change it until the marketplace entry is updated and the plugin is reinstalled.

3. **CRLF churn — normalize to LF before staging.** (`.gitattributes` now enforces LF,
   but existing working-tree flips may linger.) Before staging an edited file:
   ```bash
   tr -d '\r' < src/index.ts > src/index.ts.tmp && mv -f src/index.ts.tmp src/index.ts
   git diff HEAD --stat -- src/index.ts   # should be tiny
   ```
   Confirm a suspected EOL flip with `git diff HEAD --ignore-all-space -- <file>`
   (empty = pure EOL). **Stage narrowly** — never `git add -A`.

4. **Never spawn a bare executable name.** On Windows `spawn("fzf")` /
   `spawn("findstr")` lets `CreateProcess` search the CWD first (binary planting).
   - fzf: `resolveFzfPath()` requires an absolute `FZF_PATH` or probes known absolute
     locations, and throws instead of a bare name. Resolved lazily (at spawn time).
   - archive extract (`src/install-fzf.ts`): uses absolute `%SystemRoot%\System32\tar.exe`.
   - `findstr` resolves to `%SystemRoot%\System32\findstr.exe` (`fc48e5c`). Unix `grep`
     stays bare on purpose: `execvp` does not search the CWD.

5. **Content search is injection-safe — keep it that way.** `buildContentSearchCommand`
   returns `{cmd, args}`; `runSearchCommand` uses `spawn(cmd, args, {shell:false})`.
   **Never** switch back to `exec` with an interpolated string (that was CVE-class
   command injection, fixed in 1.1.2). `tests/test_content_search_injection.js` pins it.

## Config

- `plugin/.mcp.json` is committed and sets no `FZF_PATH`: the server uses the bundled
  `plugin/bundle/bin/fzf.exe`. Set an absolute `FZF_PATH` in an `env` block only to
  override it. A root `.mcp.json` stays gitignored (local machine config).

## Testing & git

- Tests: `bun run test` — build, bundle, then `node --test tests/*.js` (Node built-in
  runner; the five test files add no dependencies).
- `main` has branch protection: build matrix `[ubuntu-latest, windows-latest]`.
- Verify a push by SHA, not exit code:
  `git rev-parse HEAD` == `git ls-remote origin -h refs/heads/main | cut -f1`.

## Publishing

`.github/workflows/publish.yml` checks each `v*` tag. It stops when the tag does not match the
`package.json` version. It stops when `sbom.json` names another version than `package.json`
(`scripts/check-sbom-version.mjs`). It installs, type-checks, builds, tests and packs the package
(`npm pack --dry-run`: `package.json`, `main` and `bin` must be in it).

- With the repository secret `NPM`, a tag push also publishes a version that is not on npm yet, with provenance.
- Without the secret, the package is published by hand. The run then publishes nothing. It waits up to
  `REGISTRY_WAIT_MINUTES` for the version on npm, warns when it is still absent, and ends green with the
  notice "Published by hand". A lookup error that is not a 404 fails the run.
- A manual run (`workflow_dispatch`) takes a `tag` input and a branch whose `package.json` holds that
  version. It runs the same checks and never publishes. It fails when the version is absent on npm, so
  run it after a hand publish to confirm the release.
- Release step: after each version bump, run `bun install --frozen-lockfile` and `bun run sbom`, and
  commit `sbom.json` with the bump. `bun run check:sbom` fails when the `version`, `bom-ref` or `purl`
  of the root component differs from `package.json`. CI and the `Publish` workflow run it.
- `scripts/check-npm-registry.mjs` does the registry lookup. Exit 0: on npm. Exit 2: absent. Exit 1: the
  lookup failed.

## Sanity checks before commit

```bash
bun run typecheck && bun run test   # builds, bundles, runs node --test
bun run check:sbom                  # after a version bump: bun install --frozen-lockfile && bun run sbom
git diff --cached | grep -i "$USERNAME" || echo "no personal path staged"
```

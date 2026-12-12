# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added

- **Publish to npm on a release tag.** The new workflow `.github/workflows/publish.yml` runs when a `v*` tag is pushed. It refuses a tag that is not exactly the `package.json` version (`scripts/publish-version-guard.mjs`). It skips the publish when that version is already on npm, so a re-run is harmless. It then installs, typechecks, builds, tests, and runs `npm publish --provenance --access public`. The job needs the repository secret `NPM`. If the secret is empty, the first step fails with a clear message and nothing publishes.

### Fixed

- **`sbom.json` describes the current release, and a check keeps it so.** The file named version 1.1.2 while the package is 2.1.0. It had been written once, from `@cyclonedx/cyclonedx-npm` 4.2.1, and nothing wrote it again. `bun run sbom` now writes it with that same tool and version, from the tree that `bun install --frozen-lockfile` installs, so the 9 components are the ones in `bun.lock` (the old file listed 91 from an older tree). The author and license fields of the root component are unchanged; the root component gains the `engines` properties of `package.json`. `bun run check:sbom` (`scripts/check-sbom-version.mjs`) fails when the `version`, `bom-ref` or `purl` of the root component differs from `package.json`. The `CI` workflow and the `Publish` workflow run it. After each version bump, run `bun install --frozen-lockfile` and `bun run sbom`, and commit `sbom.json` with the bump. `tests/test_check_sbom_version.js` pins the check and compares the committed files.
- **The `Publish` workflow ends green when the repository has no `NPM` secret.** The repository has no secret and releases are published by hand, so the first step would exit 1 on every `v*` tag. Now the job maps the secret to a true or false value, prints "set" or "unset", and never prints the secret. Without the secret it still refuses a tag that differs from `package.json`, installs, type-checks, builds, runs the tests and packs the package (`npm pack --dry-run`; `package.json`, `main` and `bin` must be in it). It then waits up to `REGISTRY_WAIT_MINUTES` (10) for the version on npm and ends with the notice "Published by hand" and a step summary. A version that is still absent after the wait is a warning, not a failure, and a lookup error that is not a 404 fails the run. With the secret, a tag push publishes as before. The install, type check, build and test steps now also run when the version is already on npm and the run cannot publish.
- **A manual run of `Publish` checks a tag and never publishes.** The new `workflow_dispatch` trigger takes a tag name and runs the same checks on the selected branch. It fails when the version is absent on npm, so run it after a hand publish to confirm the release. `scripts/check-npm-registry.mjs` does the registry lookup for both runs. It exits 0 when the version is on npm, 2 when it is absent and 1 when the lookup fails. `tests/test_check_npm_registry.js` pins the three exit codes, the wait and the command line.

- **The Dependabot bun.lock workflow no longer leaves a PR BLOCKED.** GitHub holds the
  `pull_request` runs that the workflow's lockfile push triggers at `action_required`, and a
  `workflow_dispatch` run never reaches the PR's required checks. The workflow now approves the
  held runs on the commit that it pushed, in place of the dispatch step. `head_ref` now reaches
  the shell through `env:`, and only a Dependabot push cancels an in-flight run.

- **Removed the dead root `npm` Dependabot entry.** No dependency-update ecosystem works on a
  Bun-managed root right now: `bun` fails with "Unsupported bun.lock 'lockfileVersion' 2" and `npm`
  aborts during file fetching with "npm_and_yarn ecosystem cannot update bun.lock". Each error
  recommends the other. Measured fleet-wide 2026-10-01: 19 dead updater jobs. The entry was failing
  weekly and proposing nothing, so it was removed and the reason recorded in `dependabot.yml`.
  Security alerts are unaffected; automated remediation is what stops. `github-actions` updates
  continue.

## [2.1.0] - 2026-09-23

### Changed

- **The plugin now lives in `plugin/`, and it registers its MCP server.** The
  marketplace entry installed the whole repo root. The root has `package.json` and
  `bun.lock`, so Claude Code ran a dependency install and the 2.0.0 cache held 14 MB of
  `node_modules` (20 MB total). The root also had no `.mcp.json` (it was gitignored),
  so the installed plugin started NO server; only its skill loaded. `plugin/` now holds
  `.claude-plugin/plugin.json`, a committed `.mcp.json`, `bundle/` and `skills/` only.
  The marketplace entry must use `git-subdir` with `path: "plugin"`. `plugin/.mcp.json`
  sets no `FZF_PATH`, so the bundled `fzf.exe` is used. Verified from a copy of
  `plugin/` with every non-built-in `require` denied: `initialize`, `tools/list`
  (3 tools) and a `fuzzy_filter` call all succeed. Version 2.1.0.

### Changed

- **Migrated to TypeScript on Bun.** `index.js` and `install-fzf.js` become
  `src/index.ts` and `src/install-fzf.ts`, compiled by `tsc` to `dist/`. TypeScript
  7.0.2, Bun 1.4.2, Node >= 24. Output stays **CommonJS**: this package ships a
  `.cjs` bundle and a postinstall step, and its security tests stub
  `child_process.spawn` through the REQUIRE CACHE -- a technique ESM cannot
  reproduce. Converting them would have deleted the coverage they exist for, so the
  three test files stay CommonJS and now load from `dist/`.

  The conversion was driven by `tsc --strict`, not a rewrite. Beyond annotations it
  found: `proc.stdout` / `proc.stderr` used without the null check `spawn` requires,
  a 301/302 redirect followed to `response.headers.location` without checking the
  header exists, and seven `catch` sites reading `.message` off an `unknown` throw.

### Added

- **`scripts/bundle.mjs` -- `bundle/index.cjs` finally has a build.** It was a
  committed artifact with NO reproducible build, so nothing could tell whether it
  still matched the source. `esbuild` is pinned to an exact version (not a caret)
  because the new CI gate compares bytes: two consecutive rebuilds were verified
  byte-identical before the gate was added.

- **A CI bundle-parity gate.** CI rebuilds the bundle and fails on a dirty tree, so a
  stale committed bundle can no longer ship. This closes a gap that was on the
  workspace tracker.

- **`scripts/postinstall.mjs`.** `postinstall` runs BEFORE any build, so it cannot
  point straight at `dist/install-fzf.js` -- that works for a published tarball and
  breaks every fresh clone. The shim runs the compiled installer when present and
  explains the skip when not.

### Fixed

- **CI no longer uses `--if-present` on every stage** (it succeeds silently when a
  script is missing, so a rename produces a green run that checked nothing), and Bun
  moves to 1.4.2 there.

## [2.0.0] - 2026-09-05

### Changed

- **Ported from `@modelcontextprotocol/sdk@1.x` to the MCP 2.0 packages**
  (`@modelcontextprotocol/server` + `@modelcontextprotocol/core` `^2.0.0`). Not an import
  swap: handlers now register by spec method name (`setRequestHandler("tools/list", ...)`,
  `setRequestHandler("tools/call", ...)`) instead of by schema object, which the v1 form
  throws on under v2; and `serveStdio()` replaces `connect(new StdioServerTransport())` and
  owns the transport lifecycle. Verified against the built plugin artifact
  (`bundle/index.cjs`, regenerated with esbuild) over a real stdio handshake, not just a
  passing test run: negotiates `2025-11-25` (the SDK's actual latest protocol version) and
  `tools/list` returns all 3 tools. Wire protocol is unchanged before and after — this is a
  dependency-generation change only.

### Fixed

- **Auto-merged Dependabot commits could land on the default branch with no CI run.** The
  auto-merge workflow merges with `GITHUB_TOKEN`, and GitHub's recursion guard suppresses workflow
  triggers for pushes made with that token, so `on: push` never fires for those commits. Measured
  across this repo's recent history before changing anything. The merge gate itself holds — branch
  protection requires the checks, and auto-merge cannot merge until they pass on the pull request —
  so what is lost is post-merge telemetry: the default branch's own history goes dark for every
  auto-merged bump. CI now also runs on a nightly `schedule` (07:00 UTC) and on `workflow_dispatch`,
  so the branch is exercised regardless of who pushed it and a gap can be backfilled on the spot.
  Chosen over granting the auto-merge workflow a PAT, which would restore the trigger but widens
  that token's blast radius to close a telemetry hole rather than a gate hole. (4b80bbe)

## [1.3.0] - 2026-08-12

> Rolls up two gaps: the companion-skill addition below (`1.2.0`, dated
> 2026-07-06) was tagged in `.claude-plugin/plugin.json` and the marketplace
> but never bumped in `package.json`, tagged in git, or published to npm —
> pushed is not published. This release carries it forward together with the
> security fixes below so `package.json`/the git tag/npm catch up to what the
> plugin manifest already claimed.

### Added

- **Windows CI leg.** CI ran on `ubuntu-latest` only — but Windows is the *production*
  platform for this MCP server (it runs on the user's Windows box), so CI had never once
  tested the OS the server actually ships on. The `build` job now runs a
  `[ubuntu-latest, windows-latest]` matrix.

### Security

- **Resolve the `fzf` binary to an absolute path; never spawn a bare name**
  (CWE-426/427, executable search-path hijacking / binary planting).
  `getFzfPath()` fell back to `return 'fzf'` and returned `FZF_PATH` verbatim; on
  Windows `spawn("fzf", …)` makes `CreateProcess` search the current working
  directory first, so an `fzf.exe` planted in the CWD could be executed. Renamed
  to `resolveFzfPath()`: rejects a non-absolute `FZF_PATH` (throws), keeps the
  bundled-binary check, probes known absolute install locations (winget
  Links/Packages, scoop, Program Files on Windows; `/usr/*` and `~/.fzf` on Unix),
  and throws a clear error instead of a bare name. Resolution is now lazy (at
  spawn time) so importing the module never throws when fzf is absent. Mirrored in
  `bundle/index.cjs`.

- **Extract archives with bsdtar (`%SystemRoot%\System32\tar.exe`) instead of
  PowerShell `Expand-Archive`.** `extractArchive` in `install-fzf.js` shelled out to
  `Expand-Archive`, whose `Microsoft.PowerShell.Archive` module fails to load on some
  Windows hosts (`CouldNotAutoloadMatchingModule`) — breaking the `fzf` install and
  the extraction test. It now invokes the **absolute-path** System32 bsdtar (handles
  `.zip` natively, tolerates spaces, no shell, and — being absolute — not subject to
  CWD binary-planting) and creates the destination directory first.

- **Resolve `findstr` to an absolute path in content search** (same binary-planting
  class, defense-in-depth). `buildContentSearchCommand` returned a bare
  `cmd: "findstr"`; even with `spawn(shell:false)`, Windows `CreateProcess` searches
  the CWD first, so a planted `findstr.exe` could run. It now resolves to
  `%SystemRoot%\System32\findstr.exe`. Unix `grep` is left as-is (`execvp` does not
  search the CWD). Mirrored in `bundle/index.cjs`.

- **Force `@hono/node-server` >= 2.0.5 via an npm `override`** (Dependabot #29 —
  path traversal in `serve-static` on Windows via an encoded backslash `%5C`). It
  is a transitive dependency of `@modelcontextprotocol/sdk` (`^1.19.9`, which
  capped it below the patch). This server uses only the stdio transport, so
  `serve-static` is never reached, but the override raises it to 2.0.11 to clear
  the alert.

### Tests

- Added `tests/test_fzf_path_resolution.js` — pins the invariant that
  `resolveFzfPath()` rejects a relative `FZF_PATH` (`fzf`, `./fzf`, `bin/fzf.exe`,
  …), honors an absolute one, and never returns a bare/relative name (absolute
  path or throw). Runs against both `index.js` and `bundle/index.cjs` to guard
  against source/bundle parity drift.
- `tests/test_extract_archive.js` now builds its fixture zip with System32 bsdtar
  instead of PowerShell `Compress-Archive`, so it no longer depends on the flaky
  `Microsoft.PowerShell.Archive` module.

## [1.2.0] - 2026-07-06

### Added
- **Companion skill** — `fzf` (`fzf-mcp:fzf`, `/fzf`), a judgment layer over
  the 3 tools that steers toward `fuzzy_filter` for a list already in hand,
  `fuzzy_search_files` / `fuzzy_search_content` for filesystem walks, and
  flags when an indexed lookup (`everything-mcp`) would be faster than fzf's
  live directory walk. Ships at `skills/fzf/SKILL.md`.

## [1.1.4] - 2026-06-26

### Security
- **Harden archive extraction in `install-fzf.js` against shell injection** (defense-in-depth, CWE-78). `extractArchive` built `powershell -Command "..."` and `tar ... "..."` by interpolating the archive/destination paths into a shell string passed to `execSync`. The paths are internal (derived from `__dirname` + a constant filename), so this was not remotely exploitable, but an install directory whose path contained `$(...)`/backticks (Unix) or a PowerShell subexpression could break extraction or execute code, and paths with spaces were fragile. Both branches now use `execFileSync` with no shell: the Windows branch passes paths via environment variables read with `$Env:` + `-LiteralPath` (zero interpolation, `-NoProfile`/`-NonInteractive`), and the Unix branch passes paths as argv elements to `tar`.

### Tests
- Added `tests/test_extract_archive.js` — real archive round-trip on the current platform (zip via PowerShell on Windows, tar.gz on Unix) extracted into a destination directory containing a space, asserting the file and its contents survive. `install-fzf.js` now exports `extractArchive`/`getDownloadInfo` and only auto-runs `install()` under `require.main === module`, so it can be required without side effects.

### Fixed
- Synced the MCP server `version` reported by `index.js` (was `1.0.0`) to the package version.

## [1.1.3] - 2026-05-01

### Documentation
- Add CycloneDX SBOM (sbom.json).

### Tests
- Added `tests/test_content_search_injection.js` (10 tests, Node built-in test runner — no new dependencies) — regression coverage for the v1.1.2 command-injection fix in `fuzzy_search_content`. Asserts that for a 14-payload battery (Windows quote-breakers, POSIX chaining, subshell expansion, pipe-to-attacker, newline injection, glob, null-byte) the user's query/directory/filePattern flow into `child_process.spawn` as their own argv elements with `shell: false` — never concatenated into a shell string. Also covers 7 legitimate-input cases (filenames with spaces, unicode, dash-prefixed queries that look like flags). `npm test` now runs the suite.

### Refactor
- Extracted argv construction in `fuzzy_search_content` into the pure helper `buildContentSearchCommand(opts, platform)`. Behavior unchanged; the helper is exported alongside `runSearchCommand` so regression tests can pin the safe call shape without booting the MCP transport. `index.js` only auto-starts the stdio server when invoked as `require.main === module`.

## [1.1.2] - 2026-04-30

### Security
- **Fix command-injection vulnerability in `fuzzy_search_content`** (CWE-78).
  Previous versions built the underlying `findstr`/`grep` invocation by
  string-interpolating the caller-supplied `query`, `directory`, and
  `filePattern` into a shell command that was then passed to `exec`. A
  crafted query such as `"; calc.exe & echo "` (Windows) or
  `"; rm -rf ~ #` (Unix) escaped the surrounding quotes and ran arbitrary
  commands with the privileges of the MCP server process.
  The handler now uses `child_process.spawn` with the default `shell: false`
  and passes each user-supplied value as a separate argv item, so shell
  metacharacters are interpreted as literal pattern text. The return shape
  of the tool is unchanged.

## [1.1.1]

- Fix `fuzzy_search_files` with Node.js fs module.

## [1.1.0]

- Self-contained: automatic fzf binary download on `npm install`.

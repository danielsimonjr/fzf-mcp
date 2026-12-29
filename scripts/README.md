# scripts/

Build and CI helpers. Each script is invoked through `package.json` or a
workflow; none runs on its own.

| Script | Invoked as | What it does |
|---|---|---|
| `bundle.mjs` | `bun run bundle` | esbuild-bundles `src/index.ts` into the committed `plugin/bundle/index.cjs`, the file the plugin launches. CI rebuilds it and fails on any byte difference, so a stale committed bundle cannot ship. |
| `check-npm-registry.mjs` | called by `.github/workflows/publish.yml` | Looks the version up on npm. Exit 0: on npm. Exit 2: absent. Exit 1: lookup failed. |
| `check-sbom-version.mjs` | `bun run check:sbom` | Fails when the `version`, `bom-ref` or `purl` of the root component in `sbom.json` differs from `package.json`. Runs in `CI` and `Publish`. |
| `postinstall.mjs` | npm `postinstall` | Runs the compiled installer `dist/install-fzf.js` (source `src/install-fzf.ts`) to download the `fzf` binary. Skips with a notice when `dist/` is not built yet — expected in a source checkout. |
| `publish-version-guard.mjs` | called by `.github/workflows/publish.yml` | Refuses a `v*` tag that is not exactly the `package.json` version. |

Regenerate the sbom after a version bump with `bun install --frozen-lockfile`
followed by `bun run sbom`, then commit `sbom.json` with the bump.

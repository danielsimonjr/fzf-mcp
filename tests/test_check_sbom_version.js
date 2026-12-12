/**
 * Unit tests for the sbom.json version gate (scripts/check-sbom-version.mjs).
 *
 * The gate fails when the root component of sbom.json names another version
 * than package.json. The tests also run the committed sbom.json against the
 * committed package.json, so a release that skips `bun run sbom` fails here.
 */

const { describe, it, before } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const SCRIPT = path.join(__dirname, "..", "scripts", "check-sbom-version.mjs");
const pkg = { name: "@scope/tool", version: "2.0.0" };

function sbomFor(version) {
  return {
    bomFormat: "CycloneDX",
    metadata: {
      component: {
        name: "tool",
        group: "@scope",
        version,
        "bom-ref": `@scope/tool@${version}`,
        purl: `pkg:npm/%40scope/tool@${version}?vcs_url=git%2Bhttps%3A%2F%2Fexample.test%2Ftool.git`,
      },
    },
  };
}

describe("check-sbom-version", () => {
  let lib;

  before(async () => {
    lib = await import(pathToFileURL(SCRIPT).href);
  });

  describe("versionFromPurl", () => {
    it("reads the version before the query string", () => {
      assert.equal(lib.versionFromPurl("pkg:npm/%40scope/tool@1.2.3?vcs_url=x"), "1.2.3");
    });

    it("reads a version when there is no query string", () => {
      assert.equal(lib.versionFromPurl("pkg:npm/tool@1.2.3"), "1.2.3");
    });

    it("returns null when there is no version", () => {
      assert.equal(lib.versionFromPurl("pkg:npm/tool"), null);
      assert.equal(lib.versionFromPurl("pkg:npm/tool@"), null);
      assert.equal(lib.versionFromPurl(undefined), null);
    });
  });

  describe("sbomMismatches", () => {
    it("accepts a file that names the package version in all three fields", () => {
      assert.deepEqual(lib.sbomMismatches(sbomFor("2.0.0"), pkg), []);
    });

    it("reports a stale version in all three fields", () => {
      const problems = lib.sbomMismatches(sbomFor("1.0.0"), pkg);
      assert.equal(problems.length, 3);
      const text = problems.join("\n");
      assert.match(text, /component version is 1\.0\.0/);
      assert.match(text, /bom-ref/);
      assert.match(text, /purl version is 1\.0\.0/);
    });

    it("reports a file whose version field was edited alone", () => {
      const sbom = sbomFor("1.0.0");
      sbom.metadata.component.version = "2.0.0";
      const problems = lib.sbomMismatches(sbom, pkg);
      assert.equal(problems.length, 2);
      assert.match(problems.join("\n"), /bom-ref/);
      assert.match(problems.join("\n"), /purl/);
    });

    it("reports another package name", () => {
      const sbom = sbomFor("2.0.0");
      sbom.metadata.component.name = "other";
      assert.match(lib.sbomMismatches(sbom, pkg).join("\n"), /component name is @scope\/other/);
    });

    it("reports a file that is not a CycloneDX document", () => {
      assert.deepEqual(lib.sbomMismatches({ bomFormat: "SPDX" }, pkg), ["bomFormat is not CycloneDX"]);
    });

    it("reports a file with no root component", () => {
      assert.deepEqual(lib.sbomMismatches({ bomFormat: "CycloneDX", metadata: {} }, pkg), [
        "metadata.component is missing",
      ]);
    });
  });

  describe("committed sbom.json", () => {
    it("describes the version in package.json", () => {
      const sbom = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "sbom.json"), "utf8"));
      const committed = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
      assert.deepEqual(lib.sbomMismatches(sbom, committed), []);
    });
  });
});

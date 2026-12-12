/**
 * Unit tests for the npm registry lookup (scripts/check-npm-registry.mjs).
 *
 * The publish workflow reads the exit code of this script: 0 when the version
 * is on npm, 2 when it is absent, 1 when the lookup fails. The tests use a
 * fake fetch and a fake clock, plus a local HTTP server for the command line.
 */

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const { createServer } = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { promisify } = require("node:util");

const run = promisify(execFile);
const SCRIPT = path.join(__dirname, "..", "scripts", "check-npm-registry.mjs");

function reply(status, body) {
  return async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
}

/** Check that `actual` holds each key of `expected` with an equal value. */
function assertLike(actual, expected) {
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(actual[key], value, `${key} of ${JSON.stringify(actual)}`);
  }
}

const base = { name: "@scope/tool", version: "1.2.3", registry: "https://registry.test", timeoutSeconds: 5 };

describe("check-npm-registry", () => {
  let lib;

  before(async () => {
    lib = await import(pathToFileURL(SCRIPT).href);
  });

  describe("versionUrl", () => {
    it("encodes the scope separator and keeps the at sign", () => {
      assert.equal(
        lib.versionUrl("https://registry.test", "@scope/tool", "1.2.3"),
        "https://registry.test/@scope%2Ftool/1.2.3",
      );
    });

    it("removes trailing slashes of the registry URL", () => {
      assert.equal(lib.versionUrl("https://registry.test//", "tool", "1.0.0"), "https://registry.test/tool/1.0.0");
    });
  });

  describe("lookupOnce", () => {
    it("returns found for status 200 with the asked version", async () => {
      const result = await lib.lookupOnce({ ...base, fetchImpl: reply(200, { version: "1.2.3" }) });
      assert.equal(result.status, "found");
    });

    it("returns absent for status 404", async () => {
      const result = await lib.lookupOnce({ ...base, fetchImpl: reply(404, { error: "not found" }) });
      assert.equal(result.status, "absent");
    });

    it("returns error for a status that is not 200 or 404", async () => {
      const result = await lib.lookupOnce({ ...base, fetchImpl: reply(503, {}) });
      assert.equal(result.status, "error");
      assert.match(result.detail, /503/);
    });

    it("returns error when the answer names another version", async () => {
      const result = await lib.lookupOnce({ ...base, fetchImpl: reply(200, { version: "9.9.9" }) });
      assert.equal(result.status, "error");
      assert.match(result.detail, /9\.9\.9/);
    });

    it("returns error, and does not throw, when the network fails", async () => {
      const failing = async () => {
        throw new Error("socket hang up");
      };
      const result = await lib.lookupOnce({ ...base, fetchImpl: failing });
      assert.equal(result.status, "error");
      assert.match(result.detail, /socket hang up/);
    });
  });

  describe("checkRegistry", () => {
    /** A fetch that returns the given statuses in order, and a clock that only sleep moves. */
    function scripted(statuses) {
      let call = 0;
      let clock = 0;
      const sleeps = [];
      const fetchImpl = async () => {
        const status = statuses[Math.min(call, statuses.length - 1)];
        call += 1;
        return new Response(JSON.stringify(status === 200 ? { version: "1.2.3" } : {}), { status });
      };
      return {
        sleeps,
        options: {
          ...base,
          waitSeconds: 0,
          intervalSeconds: 30,
          fetchImpl,
          now: () => clock,
          sleep: async (ms) => {
            sleeps.push(ms);
            clock += ms;
          },
        },
      };
    }

    it("makes one lookup when the wait is 0", async () => {
      const { options, sleeps } = scripted([404]);
      const result = await lib.checkRegistry(options);
      assertLike(result, { status: "absent", lookups: 1 });
      assert.deepEqual(sleeps, []);
    });

    it("stops at the first lookup that finds the version", async () => {
      const { options, sleeps } = scripted([404, 404, 200]);
      const result = await lib.checkRegistry({ ...options, waitSeconds: 600 });
      assertLike(result, { status: "found", lookups: 3 });
      assert.deepEqual(sleeps, [30000, 30000]);
    });

    it("returns absent when the version does not appear before the end of the wait", async () => {
      const { options } = scripted([404]);
      const result = await lib.checkRegistry({ ...options, waitSeconds: 60 });
      assertLike(result, { status: "absent", lookups: 3 });
    });

    it("keeps looking after an error and finds the version", async () => {
      const { options } = scripted([503, 200]);
      const result = await lib.checkRegistry({ ...options, waitSeconds: 60 });
      assertLike(result, { status: "found", lookups: 2 });
    });

    it("returns error when the last lookup of the wait is an error", async () => {
      const { options } = scripted([404, 503]);
      const result = await lib.checkRegistry({ ...options, waitSeconds: 30 });
      assertLike(result, { status: "error", lookups: 2 });
    });
  });

  describe("command line", () => {
    let server;
    let registry;

    before(async () => {
      server = createServer((request, response) => {
        response.setHeader("content-type", "application/json");
        if (request.url === "/@scope%2Ftool/1.2.3") {
          response.end(JSON.stringify({ version: "1.2.3" }));
        } else if (request.url === "/@scope%2Ftool/2.0.0") {
          response.statusCode = 404;
          response.end("{}");
        } else {
          response.statusCode = 500;
          response.end("{}");
        }
      });
      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      registry = `http://127.0.0.1:${server.address().port}`;
    });

    after(async () => {
      await new Promise((resolve) => server.close(() => resolve()));
    });

    async function exitCode(args) {
      try {
        await run(process.execPath, [SCRIPT, ...args]);
        return 0;
      } catch (error) {
        return error.code;
      }
    }

    it("exits 0 when the version is on the registry", async () => {
      assert.equal(await exitCode(["@scope/tool", "1.2.3", "--registry", registry]), 0);
    });

    it("exits 2 when the version is absent", async () => {
      assert.equal(await exitCode(["@scope/tool", "2.0.0", "--registry", registry]), 2);
    });

    it("exits 1 when the registry fails", async () => {
      assert.equal(await exitCode(["@scope/tool", "3.0.0", "--registry", registry]), 1);
    });

    it("exits 1 when the arguments are wrong", async () => {
      assert.equal(await exitCode(["@scope/tool"]), 1);
      assert.equal(await exitCode(["@scope/tool", "1.2.3", "--wait", "soon", "--registry", registry]), 1);
    });
  });
});

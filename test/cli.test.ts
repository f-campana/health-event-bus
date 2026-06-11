import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";

const CLI = "dist/src/index.js";

function run(args: string[]) {
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
}

describe("health-event CLI", () => {
  it("exits successfully for explicit help paths", () => {
    for (const args of [["--help"], ["help"], ["validate", "--help"]]) {
      const result = run(args);

      assert.equal(result.status, 0);
      assert.match(result.stdout, /Usage:/);
      assert.equal(result.stderr, "");
    }
  });

  it("keeps missing and unknown commands as errors", () => {
    const missing = run([]);
    assert.equal(missing.status, 1);
    assert.match(missing.stdout, /Usage:/);

    const unknown = run(["unknown"]);
    assert.equal(unknown.status, 1);
    assert.match(unknown.stderr, /Unknown command 'unknown'\./);
  });

  it("validates valid fixtures and rejects invalid fixtures", () => {
    const valid = run(["validate", "fixtures/valid-events.json", "--json"]);
    assert.equal(valid.status, 0);
    assert.equal(JSON.parse(valid.stdout).eventCount, 6);

    const invalid = run(["validate", "fixtures/invalid-event.json"]);
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /unknownField/);
  });

  it("redacts and exports files", async () => {
    const dir = mkdtempSync(join(tmpdir(), "health-event-bus-"));
    try {
      const redactedPath = join(dir, "redacted.json");
      const csvPath = join(dir, "events.csv");

      const redacted = run(["redact", "fixtures/valid-events.json", "--out", redactedPath, "--strip-free-text"]);
      assert.equal(redacted.status, 0);
      assert.equal(readFileSync(redactedPath, "utf8").includes("sample@example.com"), false);
      assert.equal(readFileSync(redactedPath, "utf8").includes("\"notes\""), false);

      const exported = run(["export", "fixtures/valid-events.json", "--format", "csv", "--out", csvPath]);
      assert.equal(exported.status, 0);
      assert.match(readFileSync(csvPath, "utf8"), /^eventId,type,recordedAt,primaryLabel,detailCount,tags/);
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });

  it("writes JSON Schema files", async () => {
    const dir = mkdtempSync(join(tmpdir(), "health-event-bus-"));
    try {
      const schemaPath = join(dir, "schema.json");
      const schema = run(["schema", "--out", schemaPath]);

      assert.equal(schema.status, 0);
      const parsed = JSON.parse(readFileSync(schemaPath, "utf8"));
      assert.equal(parsed.$schema, "https://json-schema.org/draft/2020-12/schema");
      assert.equal(parsed.$defs.ExportBundle.properties.schemaVersion.const, "1.0.0");
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });

  it("summarizes as JSON", () => {
    const summary = run(["summarize", "fixtures/valid-events.json", "--json"]);

    assert.equal(summary.status, 0);
    assert.equal(JSON.parse(summary.stdout).totalEvents, 6);
  });
});

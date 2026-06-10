import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { EVENT_TYPES, SCHEMA_VERSION, validateHealthDocument } from "../src/events";
import { HEALTH_EVENT_JSON_SCHEMA } from "../src/schema";

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8")) as unknown;
}

function defs(schema: Record<string, unknown>): Record<string, any> {
  return schema.$defs as Record<string, any>;
}

describe("JSON Schema", () => {
  it("keeps the checked-in schema JSON valid and current", () => {
    const schema = readJson("schema/health-event.schema.json");

    assert.deepEqual(schema, HEALTH_EVENT_JSON_SCHEMA);
  });

  it("matches supported event types and schema version", () => {
    const schemaDefs = defs(HEALTH_EVENT_JSON_SCHEMA);
    const eventRefs = schemaDefs.HealthEvent.oneOf.map((entry: { $ref: string }) => entry.$ref.replace("#/$defs/", ""));

    assert.deepEqual(eventRefs, EVENT_TYPES);
    assert.equal(schemaDefs.ExportBundle.properties.schemaVersion.const, SCHEMA_VERSION);

    for (const eventType of EVENT_TYPES) {
      assert.equal(schemaDefs[eventType].properties.type.const, eventType);
    }
  });

  it("keeps generated examples valid", () => {
    const files = readdirSync("examples").filter((file) => file.endsWith(".json")).sort();

    assert.deepEqual(files, [
      "context-event.json",
      "export-bundle.json",
      "meal-event.json",
      "medication-note.json",
      "reaction-note.json",
      "review-event.json",
      "source-evidence.json"
    ]);

    for (const file of files) {
      const result = validateHealthDocument(readJson(`examples/${file}`));
      assert.equal(result.ok, true, `${file} should validate`);
    }
  });
});

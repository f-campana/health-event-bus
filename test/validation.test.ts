import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { validateHealthDocument } from "../src/events";

function fixture(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8")) as unknown;
}

describe("validateHealthDocument", () => {
  it("accepts a valid export bundle", () => {
    const result = validateHealthDocument(fixture("fixtures/valid-events.json"));

    assert.equal(result.ok, true);
    assert.equal(result.kind, "export-bundle");
    assert.equal(result.events.length, 6);
    assert.deepEqual(
      result.events.map((event) => event.type),
      ["MealEvent", "ReactionNote", "MedicationNote", "ContextEvent", "SourceEvidence", "ReviewEvent"]
    );
  });

  it("reports clear issues for invalid events", () => {
    const result = validateHealthDocument(fixture("fixtures/invalid-event.json"));

    assert.equal(result.ok, false);
    assert(result.issues.some((issue) => issue.path === "$.eventId" && issue.code === "invalid_string"));
    assert(result.issues.some((issue) => issue.path === "$.recordedAt" && issue.code === "invalid_datetime"));
    assert(result.issues.some((issue) => issue.path === "$.unknownField" && issue.code === "unknown_key"));
    assert(result.issues.some((issue) => issue.path === "$.meal.items" && issue.code === "empty_array"));
  });

  it("guards review copy against medical inference language", () => {
    const result = validateHealthDocument(fixture("fixtures/unsafe-review.json"));

    assert.equal(result.ok, false);
    assert(result.issues.some((issue) => issue.code === "unsafe_medical_copy"));
  });

  it("rejects remote references", () => {
    const result = validateHealthDocument({
      type: "SourceEvidence",
      eventId: "remote-source",
      recordedAt: "2026-06-10T20:00:00.000Z",
      evidence: {
        kind: "document",
        title: "Remote document",
        localPath: "https://example.com/document.pdf"
      }
    });

    assert.equal(result.ok, false);
    assert(result.issues.some((issue) => issue.code === "remote_reference"));
  });
});

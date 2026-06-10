import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { validateHealthDocument } from "../src/events";
import { summarizeEvents } from "../src/summary";

describe("summarizeEvents", () => {
  it("returns descriptive counts without inference", () => {
    const validation = validateHealthDocument(JSON.parse(readFileSync("fixtures/valid-events.json", "utf8")) as unknown);
    assert.equal(validation.ok, true);

    const summary = summarizeEvents(validation.events, new Date("2026-06-11T00:00:00.000Z"));

    assert.equal(summary.totalEvents, 6);
    assert.equal(summary.generatedAt, "2026-06-11T00:00:00.000Z");
    assert.equal(summary.countsByType.MealEvent, 1);
    assert.equal(summary.meals.itemCount, 2);
    assert.equal(summary.reactions.severityCounts.mild, 1);
    assert.equal(summary.medications.statusCounts.taken, 1);
    assert.equal(summary.context.categoryCounts.sleep, 1);
    assert.equal(summary.sourceEvidence.kindCounts.receipt, 1);
    assert.equal(summary.reviews.statusCounts.reviewed, 1);
    assert.match(summary.boundary, /No causality/);
  });
});

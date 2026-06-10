import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { eventsToCsv, eventsToJsonl } from "../src/export";
import { validateHealthDocument } from "../src/events";

describe("event export", () => {
  const validation = validateHealthDocument(JSON.parse(readFileSync("fixtures/valid-events.json", "utf8")) as unknown);
  assert.equal(validation.ok, true);

  it("exports one CSV row per event", () => {
    const csv = eventsToCsv(validation.events);
    const rows = csv.trim().split("\n");

    assert.equal(rows.length, 7);
    assert.equal(rows[0], "eventId,type,recordedAt,primaryLabel,detailCount,tags");
    assert(rows[1].includes("meal-001,MealEvent"));
    assert(rows[1].includes("Breakfast"));
  });

  it("exports JSONL", () => {
    const jsonl = eventsToJsonl(validation.events);
    const lines = jsonl.trim().split("\n");

    assert.equal(lines.length, 6);
    assert.equal(JSON.parse(lines[0]).type, "MealEvent");
  });
});

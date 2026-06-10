import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { eventsToCsv, eventsToJsonl, eventsToMealItemCsv } from "../src/export";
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

  it("exports normalized meal item CSV rows", () => {
    const csv = eventsToMealItemCsv(validation.events);
    const rows = csv.trim().split("\n");

    assert.equal(rows.length, 3);
    assert.equal(rows[0], "eventId,type,recordedAt,mealName,itemIndex,itemName,quantity,unit,brand,preparation,ingredients,tags");
    assert(rows[1].includes("meal-001,MealEvent"));
    assert(rows[1].includes("Breakfast,1,Oatmeal,1,bowl"));
    assert(rows[1].endsWith("oats|water,breakfast|sample"));
    assert(rows[2].includes("Breakfast,2,Coffee,1,cup"));
  });

  it("exports JSONL", () => {
    const jsonl = eventsToJsonl(validation.events);
    const lines = jsonl.trim().split("\n");

    assert.equal(lines.length, 6);
    assert.equal(JSON.parse(lines[0]).type, "MealEvent");
  });
});

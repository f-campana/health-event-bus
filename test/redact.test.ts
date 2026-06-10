import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { redactDocument } from "../src/redact";

describe("redactDocument", () => {
  it("removes structured identifiers and scrubs inline identifiers", () => {
    const input = JSON.parse(readFileSync("fixtures/valid-events.json", "utf8")) as Record<string, unknown>;
    const result = redactDocument(input);
    const output = result.document as { events: Array<Record<string, unknown>> };

    assert.equal("subject" in output.events[0], false);
    assert.equal(result.stats.removedIdentifierFields > 0, true);
    assert.equal(JSON.stringify(output).includes("sample@example.com"), false);
    assert.equal(JSON.stringify(output).includes("[REDACTED]"), true);
  });

  it("removes free-text fields when requested", () => {
    const input = JSON.parse(readFileSync("fixtures/valid-events.json", "utf8")) as unknown;
    const result = redactDocument(input, { stripFreeText: true });
    const output = JSON.stringify(result.document);

    assert.equal(output.includes("\"notes\""), false);
    assert.equal(output.includes("\"summary\""), false);
    assert.equal(result.stats.removedFreeTextFields > 0, true);
  });
});

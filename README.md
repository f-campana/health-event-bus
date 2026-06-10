# Health Event Bus

`health-event-bus` is a local TypeScript/Node CLI and event schema for health-adjacent personal data workflows. It validates, redacts, exports, and summarizes JSON health or food journal events without medical inference.

It is intentionally local-only: no cloud service, network call, sync feature, diagnosis, treatment advice, causality inference, or safety recommendation is built into the CLI.

## Install

```sh
npm install
npm run check
```

For local CLI use after building:

```sh
npm run build
node dist/src/index.js --help
```

When installed as a package, the binary name is `health-event`.

## Commands

```sh
health-event validate file.json
health-event redact file.json --out redacted.json
health-event redact file.json --out redacted.json --strip-free-text
health-event export file.json --format csv --out events.csv
health-event export file.json --format csv-items --out meal-items.csv
health-event export file.json --format jsonl --out events.jsonl
health-event schema --out schema.json
health-event summarize file.json --json
```

The CLI accepts a single event, an array of events, or an `ExportBundle`:

```json
{
  "type": "ExportBundle",
  "bundleId": "bundle-2026-06-10",
  "createdAt": "2026-06-10T21:00:00.000Z",
  "schemaVersion": "1.0.0",
  "events": [
    {
      "type": "ContextEvent",
      "eventId": "context-001",
      "recordedAt": "2026-06-10T07:00:00.000Z",
      "context": {
        "category": "sleep",
        "value": 7.5,
        "unit": "hours"
      }
    }
  ]
}
```

## Event Types

- `MealEvent`: meal and food item log.
- `ReactionNote`: neutral observation note with optional severity and related event IDs.
- `MedicationNote`: neutral medication or supplement log.
- `ContextEvent`: sleep, stress, activity, hydration, environment, or other context.
- `SourceEvidence`: local evidence reference such as a receipt, photo, document, device reading, or lab result.
- `ReviewEvent`: descriptive review status and notes.
- `ExportBundle`: portable wrapper for a group of events.

Validation is strict: unknown keys are rejected, required fields must be present, date-times must be ISO 8601 strings, and remote HTTP(S) references are rejected.

## JSON Schema and Examples

The machine-readable JSON Schema is generated from `src/schema.ts`:

```sh
npm run schema
health-event schema --out schema.json
health-event schema
```

The checked-in schema lives at `schema/health-event.schema.json`. It covers single events, event arrays, and `ExportBundle` documents. The CLI validator remains authoritative for runtime checks, including local-only reference enforcement and review copy that avoids causality, diagnosis, treatment, or safety guidance.

Examples are generated from `fixtures/valid-events.json`:

```sh
npm run examples
```

Generated files live in `examples/` and include one `ExportBundle` plus one example per supported event type.

## CSV Exports

`--format csv` exports one row per event with a compact descriptive label. `--format csv-items` exports one row per `MealEvent.meal.items[]` entry with event context, meal name, item fields, ingredients, and tags. Other nested arrays remain in the event-level CSV or JSONL exports until a broader normalization pass is needed.

## Redaction

Default redaction removes structured direct identifier fields such as `subject`, `email`, `phone`, `dateOfBirth`, `address`, `externalId`, and `reviewer`. It also scrubs inline email addresses and phone-like values from remaining strings.

Use `--strip-free-text` when notes and other free-text fields should be removed too. Free-text keys include `notes`, `description`, `comment`, `freeText`, `rawText`, `text`, and `summary`.

## Summary Boundary

Summaries contain descriptive counts only: event totals, type counts, date range, tag counts, and simple per-type buckets. The code does not infer causes, diagnoses, treatments, safety, allergies, intolerances, or recommendations.

`ReviewEvent.review.summary` and `ReviewEvent.review.notes` include an unsafe-copy guard that rejects language shaped like causality, diagnosis, treatment, or safety guidance.

## Development

```sh
npm run typecheck
npm test
npm run check
```

Fixtures live in `fixtures/`. Tests use Node's built-in test runner.

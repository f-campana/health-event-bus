import { EVENT_TYPES, SCHEMA_VERSION, type HealthEventType } from "./events";

export type JsonSchema = Record<string, unknown>;

export const HEALTH_EVENT_SCHEMA_ID = `urn:health-event-bus:schema:${SCHEMA_VERSION}`;

const baseEventProperties: JsonSchema = {
  type: { enum: EVENT_TYPES },
  eventId: { $ref: "#/$defs/NonEmptyString" },
  recordedAt: { $ref: "#/$defs/IsoDateTime" },
  schemaVersion: { const: SCHEMA_VERSION },
  timezone: { type: "string" },
  source: { $ref: "#/$defs/SourceRef" },
  subject: { $ref: "#/$defs/SubjectRef" },
  tags: { $ref: "#/$defs/NonEmptyStringArray" }
};

export const HEALTH_EVENT_JSON_SCHEMA: JsonSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: HEALTH_EVENT_SCHEMA_ID,
  title: "Health Event Bus Document",
  description:
    "Machine-readable schema for local health-adjacent event records. The CLI validator remains authoritative for semantic safety guards and local-only reference checks.",
  $comment: "Generated from src/schema.ts. Run npm run schema to refresh schema/health-event.schema.json.",
  oneOf: [
    { $ref: "#/$defs/HealthEvent" },
    {
      title: "HealthEventArray",
      type: "array",
      items: { $ref: "#/$defs/HealthEvent" }
    },
    { $ref: "#/$defs/ExportBundle" }
  ],
  $defs: {
    HealthEvent: {
      oneOf: EVENT_TYPES.map((eventType) => ({ $ref: `#/$defs/${eventType}` }))
    },
    ExportBundle: {
      type: "object",
      additionalProperties: false,
      required: ["type", "bundleId", "createdAt", "schemaVersion", "events"],
      properties: {
        type: { const: "ExportBundle" },
        bundleId: { $ref: "#/$defs/NonEmptyString" },
        createdAt: { $ref: "#/$defs/IsoDateTime" },
        schemaVersion: { const: SCHEMA_VERSION },
        events: {
          type: "array",
          minItems: 1,
          items: { $ref: "#/$defs/HealthEvent" }
        },
        notes: { type: "string" }
      }
    },
    MealEvent: eventDefinition(
      "MealEvent",
      {
        meal: {
          type: "object",
          additionalProperties: false,
          required: ["items"],
          properties: {
            name: { type: "string" },
            items: {
              type: "array",
              minItems: 1,
              items: { $ref: "#/$defs/MealItem" }
            }
          }
        },
        notes: { type: "string" }
      },
      ["meal"]
    ),
    ReactionNote: eventDefinition(
      "ReactionNote",
      {
        reaction: {
          type: "object",
          additionalProperties: false,
          required: ["label"],
          properties: {
            label: { $ref: "#/$defs/NonEmptyString" },
            severity: { enum: ["mild", "moderate", "strong", "unknown"] },
            startedAt: { $ref: "#/$defs/IsoDateTime" },
            durationMinutes: { type: "number", minimum: 0 },
            observations: { $ref: "#/$defs/NonEmptyStringArray" },
            relatedEventIds: { $ref: "#/$defs/NonEmptyStringArray" }
          }
        },
        notes: { type: "string" }
      },
      ["reaction"]
    ),
    MedicationNote: eventDefinition(
      "MedicationNote",
      {
        medication: {
          type: "object",
          additionalProperties: false,
          required: ["name", "status"],
          properties: {
            name: { $ref: "#/$defs/NonEmptyString" },
            status: { enum: ["taken", "planned", "skipped", "unknown"] },
            takenAt: { $ref: "#/$defs/IsoDateTime" },
            dose: { $ref: "#/$defs/Dose" }
          }
        },
        notes: { type: "string" }
      },
      ["medication"]
    ),
    ContextEvent: eventDefinition(
      "ContextEvent",
      {
        context: {
          type: "object",
          additionalProperties: false,
          required: ["category", "value"],
          properties: {
            category: { enum: ["sleep", "stress", "activity", "hydration", "environment", "other"] },
            value: { type: ["string", "number", "boolean"] },
            unit: { type: "string" },
            startedAt: { $ref: "#/$defs/IsoDateTime" },
            endedAt: { $ref: "#/$defs/IsoDateTime" },
            notes: { type: "string" }
          }
        },
        notes: { type: "string" }
      },
      ["context"]
    ),
    SourceEvidence: eventDefinition(
      "SourceEvidence",
      {
        evidence: {
          type: "object",
          additionalProperties: false,
          required: ["kind", "title"],
          properties: {
            kind: { enum: ["receipt", "photo", "document", "device-reading", "lab-result", "other"] },
            title: { $ref: "#/$defs/NonEmptyString" },
            capturedAt: { $ref: "#/$defs/IsoDateTime" },
            localPath: { $ref: "#/$defs/LocalReferenceString" },
            checksum: { type: "string" },
            notes: { type: "string" }
          }
        },
        notes: { type: "string" }
      },
      ["evidence"]
    ),
    ReviewEvent: eventDefinition(
      "ReviewEvent",
      {
        review: {
          type: "object",
          additionalProperties: false,
          required: ["status"],
          properties: {
            status: { enum: ["needs-review", "reviewed", "dismissed"] },
            relatedEventIds: { $ref: "#/$defs/NonEmptyStringArray" },
            reviewer: { type: "string" },
            summary: {
              type: "string",
              description:
                "Descriptive review text only. The CLI validator rejects causality, diagnosis, treatment, and safety guidance language."
            },
            notes: {
              type: "string",
              description:
                "Descriptive review notes only. The CLI validator rejects causality, diagnosis, treatment, and safety guidance language."
            }
          }
        }
      },
      ["review"]
    ),
    MealItem: {
      type: "object",
      additionalProperties: false,
      required: ["name"],
      properties: {
        name: { $ref: "#/$defs/NonEmptyString" },
        quantity: { type: "number" },
        unit: { type: "string" },
        brand: { type: "string" },
        preparation: { type: "string" },
        ingredients: { $ref: "#/$defs/NonEmptyStringArray" },
        notes: { type: "string" }
      }
    },
    Dose: {
      type: "object",
      additionalProperties: false,
      required: ["amount", "unit"],
      properties: {
        amount: { type: "number", minimum: 0 },
        unit: { $ref: "#/$defs/NonEmptyString" }
      }
    },
    SourceRef: {
      type: "object",
      additionalProperties: false,
      required: ["type"],
      properties: {
        type: { enum: ["manual", "import", "device", "document", "other"] },
        label: { type: "string" },
        localPath: { $ref: "#/$defs/LocalReferenceString" },
        uri: { $ref: "#/$defs/LocalReferenceString" },
        checksum: { type: "string" }
      }
    },
    SubjectRef: {
      type: "object",
      additionalProperties: false,
      properties: {
        personId: { type: "string" },
        displayName: { type: "string" },
        email: { type: "string" },
        phone: { type: "string" },
        dateOfBirth: { $ref: "#/$defs/IsoDate" },
        externalId: { type: "string" },
        address: { type: "string" },
        notes: { type: "string" }
      }
    },
    NonEmptyString: {
      type: "string",
      pattern: "\\S"
    },
    NonEmptyStringArray: {
      type: "array",
      items: { $ref: "#/$defs/NonEmptyString" }
    },
    IsoDateTime: {
      type: "string",
      format: "date-time",
      pattern: "^\\d{4}-\\d{2}-\\d{2}T"
    },
    IsoDate: {
      type: "string",
      format: "date",
      pattern: "^\\d{4}-\\d{2}-\\d{2}$"
    },
    LocalReferenceString: {
      type: "string",
      description: "Local path or URI. HTTP(S) remote references are rejected for local-only operation.",
      not: {
        pattern: "^[Hh][Tt][Tt][Pp][Ss]?://"
      }
    }
  }
};

export function getHealthEventJsonSchema(): JsonSchema {
  return JSON.parse(JSON.stringify(HEALTH_EVENT_JSON_SCHEMA)) as JsonSchema;
}

function eventDefinition(type: HealthEventType, properties: JsonSchema, required: readonly string[]): JsonSchema {
  return {
    type: "object",
    additionalProperties: false,
    required: ["type", "eventId", "recordedAt", ...required],
    properties: {
      ...baseEventProperties,
      type: { const: type },
      ...properties
    }
  };
}

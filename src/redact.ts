export interface RedactOptions {
  stripFreeText?: boolean;
}

export interface RedactionStats {
  removedIdentifierFields: number;
  removedFreeTextFields: number;
  scrubbedStringValues: number;
}

export interface RedactionResult {
  document: unknown;
  stats: RedactionStats;
}

const DIRECT_IDENTIFIER_KEYS = new Set([
  "subject",
  "person",
  "patient",
  "profile",
  "personId",
  "userId",
  "accountId",
  "externalId",
  "patientId",
  "medicalRecordNumber",
  "mrn",
  "displayName",
  "fullName",
  "firstName",
  "lastName",
  "email",
  "phone",
  "dateOfBirth",
  "dob",
  "address",
  "contact",
  "reviewer"
]);

const FREE_TEXT_KEYS = new Set([
  "notes",
  "note",
  "description",
  "comment",
  "comments",
  "freeText",
  "rawText",
  "text",
  "summary"
]);

const INLINE_IDENTIFIER_PATTERNS = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\b(?:\+?\d[\d .()/-]{7,}\d)\b/g
];

export function redactDocument(document: unknown, options: RedactOptions = {}): RedactionResult {
  const stats: RedactionStats = {
    removedIdentifierFields: 0,
    removedFreeTextFields: 0,
    scrubbedStringValues: 0
  };

  return {
    document: redactValue(cloneJson(document), options, stats),
    stats
  };
}

function redactValue(value: unknown, options: RedactOptions, stats: RedactionStats): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, options, stats));
  }

  if (isPlainObject(value)) {
    const output: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      if (isDirectIdentifierKey(key)) {
        stats.removedIdentifierFields += 1;
        continue;
      }

      if (options.stripFreeText && isFreeTextKey(key)) {
        stats.removedFreeTextFields += 1;
        continue;
      }

      output[key] = redactValue(child, options, stats);
    }
    return output;
  }

  if (typeof value === "string") {
    const scrubbed = scrubInlineIdentifiers(value);
    if (scrubbed !== value) {
      stats.scrubbedStringValues += 1;
    }
    return scrubbed;
  }

  return value;
}

function isDirectIdentifierKey(key: string): boolean {
  return DIRECT_IDENTIFIER_KEYS.has(key);
}

function isFreeTextKey(key: string): boolean {
  return FREE_TEXT_KEYS.has(key);
}

function scrubInlineIdentifiers(value: string): string {
  return INLINE_IDENTIFIER_PATTERNS.reduce((current, pattern) => current.replace(pattern, "[REDACTED]"), value);
}

function cloneJson(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

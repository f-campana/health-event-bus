export const SCHEMA_VERSION = "1.0.0";

export const EVENT_TYPES = [
  "MealEvent",
  "ReactionNote",
  "MedicationNote",
  "ContextEvent",
  "SourceEvidence",
  "ReviewEvent"
] as const;

export type HealthEventType = (typeof EVENT_TYPES)[number];

export type DocumentKind = "event" | "event-array" | "export-bundle";

export interface ValidationIssue {
  path: string;
  code: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  kind?: DocumentKind;
  events: HealthEvent[];
  issues: ValidationIssue[];
}

export interface BaseEvent {
  type: HealthEventType;
  eventId: string;
  recordedAt: string;
  schemaVersion?: string;
  timezone?: string;
  source?: SourceRef;
  subject?: SubjectRef;
  tags?: string[];
}

export interface SourceRef {
  type: "manual" | "import" | "device" | "document" | "other";
  label?: string;
  localPath?: string;
  uri?: string;
  checksum?: string;
}

export interface SubjectRef {
  personId?: string;
  displayName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  externalId?: string;
  address?: string;
  notes?: string;
}

export interface MealEvent extends BaseEvent {
  type: "MealEvent";
  meal: {
    name?: string;
    items: Array<{
      name: string;
      quantity?: number;
      unit?: string;
      brand?: string;
      preparation?: string;
      ingredients?: string[];
      notes?: string;
    }>;
  };
  notes?: string;
}

export interface ReactionNote extends BaseEvent {
  type: "ReactionNote";
  reaction: {
    label: string;
    severity?: "mild" | "moderate" | "strong" | "unknown";
    startedAt?: string;
    durationMinutes?: number;
    observations?: string[];
    relatedEventIds?: string[];
  };
  notes?: string;
}

export interface MedicationNote extends BaseEvent {
  type: "MedicationNote";
  medication: {
    name: string;
    status: "taken" | "planned" | "skipped" | "unknown";
    takenAt?: string;
    dose?: {
      amount: number;
      unit: string;
    };
  };
  notes?: string;
}

export interface ContextEvent extends BaseEvent {
  type: "ContextEvent";
  context: {
    category: "sleep" | "stress" | "activity" | "hydration" | "environment" | "other";
    value: string | number | boolean;
    unit?: string;
    startedAt?: string;
    endedAt?: string;
    notes?: string;
  };
  notes?: string;
}

export interface SourceEvidence extends BaseEvent {
  type: "SourceEvidence";
  evidence: {
    kind: "receipt" | "photo" | "document" | "device-reading" | "lab-result" | "other";
    title: string;
    capturedAt?: string;
    localPath?: string;
    checksum?: string;
    notes?: string;
  };
  notes?: string;
}

export interface ReviewEvent extends BaseEvent {
  type: "ReviewEvent";
  review: {
    status: "needs-review" | "reviewed" | "dismissed";
    relatedEventIds?: string[];
    reviewer?: string;
    summary?: string;
    notes?: string;
  };
}

export type HealthEvent =
  | MealEvent
  | ReactionNote
  | MedicationNote
  | ContextEvent
  | SourceEvidence
  | ReviewEvent;

export interface ExportBundle {
  type: "ExportBundle";
  bundleId: string;
  createdAt: string;
  schemaVersion: string;
  events: HealthEvent[];
  notes?: string;
}

type Validator = (value: unknown, path: string, ctx: ValidationContext) => void;

class ValidationContext {
  readonly issues: ValidationIssue[] = [];

  issue(path: string, code: string, message: string): void {
    this.issues.push({ path, code, message });
  }
}

const BASE_EVENT_KEYS = new Set([
  "type",
  "eventId",
  "recordedAt",
  "schemaVersion",
  "timezone",
  "source",
  "subject",
  "tags"
]);

const UNSAFE_MEDICAL_COPY = [
  /\b(caused|causes|cause|triggered|triggers|due to|because of|linked to)\b/i,
  /\b(diagnosis|diagnose|diagnosed|treatment|treat|treated|therapy)\b/i,
  /\b(you should|recommend|recommended|must avoid|safe to|unsafe to)\b/i,
  /\b(allergy|intolerance|contraindicated|emergency)\b/i
];

export function validateHealthDocument(input: unknown): ValidationResult {
  const ctx = new ValidationContext();

  if (Array.isArray(input)) {
    const events = validateEventArray(input, "$", ctx);
    return result("event-array", events, ctx);
  }

  if (!isPlainObject(input)) {
    ctx.issue("$", "invalid_document", "Document must be a health event, an event array, or an ExportBundle object.");
    return result(undefined, [], ctx);
  }

  if (input.type === "ExportBundle") {
    const events = validateExportBundle(input, "$", ctx);
    return result("export-bundle", events, ctx);
  }

  const event = validateEvent(input, "$", ctx);
  return result("event", event ? [event] : [], ctx);
}

export function formatValidationIssues(issues: ValidationIssue[]): string {
  return issues.map((issue) => `${issue.path}: ${issue.message} (${issue.code})`).join("\n");
}

function result(kind: DocumentKind | undefined, events: HealthEvent[], ctx: ValidationContext): ValidationResult {
  return {
    ok: ctx.issues.length === 0,
    kind,
    events: ctx.issues.length === 0 ? events : [],
    issues: ctx.issues
  };
}

function validateExportBundle(value: Record<string, unknown>, path: string, ctx: ValidationContext): HealthEvent[] {
  assertOnlyKeys(value, ["type", "bundleId", "createdAt", "schemaVersion", "events", "notes"], path, ctx);
  assertLiteral(value.type, "ExportBundle", `${path}.type`, ctx);
  assertNonEmptyString(value.bundleId, `${path}.bundleId`, ctx);
  assertIsoDateTime(value.createdAt, `${path}.createdAt`, ctx);
  assertLiteral(value.schemaVersion, SCHEMA_VERSION, `${path}.schemaVersion`, ctx);
  assertOptionalString(value.notes, `${path}.notes`, ctx);

  if (!Array.isArray(value.events)) {
    ctx.issue(`${path}.events`, "invalid_type", "events must be an array.");
    return [];
  }

  if (value.events.length === 0) {
    ctx.issue(`${path}.events`, "empty_array", "events must contain at least one event.");
  }

  return validateEventArray(value.events, `${path}.events`, ctx);
}

function validateEventArray(values: unknown[], path: string, ctx: ValidationContext): HealthEvent[] {
  const events: HealthEvent[] = [];
  values.forEach((eventValue, index) => {
    const event = validateEvent(eventValue, `${path}[${index}]`, ctx);
    if (event) {
      events.push(event);
    }
  });
  return events;
}

function validateEvent(value: unknown, path: string, ctx: ValidationContext): HealthEvent | undefined {
  if (!isPlainObject(value)) {
    ctx.issue(path, "invalid_type", "Event must be an object.");
    return undefined;
  }

  if (value.type === "ExportBundle") {
    ctx.issue(`${path}.type`, "invalid_nested_bundle", "ExportBundle cannot be nested inside events.");
    return undefined;
  }

  if (!isHealthEventType(value.type)) {
    ctx.issue(`${path}.type`, "invalid_event_type", `type must be one of: ${EVENT_TYPES.join(", ")}.`);
    return undefined;
  }

  validateBaseEvent(value, path, ctx);

  switch (value.type) {
    case "MealEvent":
      validateMealEvent(value, path, ctx);
      break;
    case "ReactionNote":
      validateReactionNote(value, path, ctx);
      break;
    case "MedicationNote":
      validateMedicationNote(value, path, ctx);
      break;
    case "ContextEvent":
      validateContextEvent(value, path, ctx);
      break;
    case "SourceEvidence":
      validateSourceEvidence(value, path, ctx);
      break;
    case "ReviewEvent":
      validateReviewEvent(value, path, ctx);
      break;
  }

  return value as unknown as HealthEvent;
}

function validateBaseEvent(value: Record<string, unknown>, path: string, ctx: ValidationContext): void {
  assertNonEmptyString(value.eventId, `${path}.eventId`, ctx);
  assertIsoDateTime(value.recordedAt, `${path}.recordedAt`, ctx);
  assertOptionalLiteral(value.schemaVersion, SCHEMA_VERSION, `${path}.schemaVersion`, ctx);
  assertOptionalString(value.timezone, `${path}.timezone`, ctx);
  assertOptionalStringArray(value.tags, `${path}.tags`, ctx);

  if (value.source !== undefined) {
    validateSourceRef(value.source, `${path}.source`, ctx);
  }

  if (value.subject !== undefined) {
    validateSubjectRef(value.subject, `${path}.subject`, ctx);
  }
}

function validateMealEvent(value: Record<string, unknown>, path: string, ctx: ValidationContext): void {
  assertEventKeys(value, ["meal", "notes"], path, ctx);
  assertOptionalString(value.notes, `${path}.notes`, ctx);

  if (!isPlainObject(value.meal)) {
    ctx.issue(`${path}.meal`, "invalid_type", "meal must be an object.");
    return;
  }

  assertOnlyKeys(value.meal, ["name", "items"], `${path}.meal`, ctx);
  assertOptionalString(value.meal.name, `${path}.meal.name`, ctx);

  if (!Array.isArray(value.meal.items)) {
    ctx.issue(`${path}.meal.items`, "invalid_type", "meal.items must be an array.");
    return;
  }

  if (value.meal.items.length === 0) {
    ctx.issue(`${path}.meal.items`, "empty_array", "meal.items must contain at least one item.");
  }

  value.meal.items.forEach((item, index) => validateMealItem(item, `${path}.meal.items[${index}]`, ctx));
}

function validateMealItem(value: unknown, path: string, ctx: ValidationContext): void {
  if (!isPlainObject(value)) {
    ctx.issue(path, "invalid_type", "meal item must be an object.");
    return;
  }

  assertOnlyKeys(value, ["name", "quantity", "unit", "brand", "preparation", "ingredients", "notes"], path, ctx);
  assertNonEmptyString(value.name, `${path}.name`, ctx);
  assertOptionalFiniteNumber(value.quantity, `${path}.quantity`, ctx);
  assertOptionalString(value.unit, `${path}.unit`, ctx);
  assertOptionalString(value.brand, `${path}.brand`, ctx);
  assertOptionalString(value.preparation, `${path}.preparation`, ctx);
  assertOptionalStringArray(value.ingredients, `${path}.ingredients`, ctx);
  assertOptionalString(value.notes, `${path}.notes`, ctx);
}

function validateReactionNote(value: Record<string, unknown>, path: string, ctx: ValidationContext): void {
  assertEventKeys(value, ["reaction", "notes"], path, ctx);
  assertOptionalString(value.notes, `${path}.notes`, ctx);

  if (!isPlainObject(value.reaction)) {
    ctx.issue(`${path}.reaction`, "invalid_type", "reaction must be an object.");
    return;
  }

  assertOnlyKeys(
    value.reaction,
    ["label", "severity", "startedAt", "durationMinutes", "observations", "relatedEventIds"],
    `${path}.reaction`,
    ctx
  );
  assertNonEmptyString(value.reaction.label, `${path}.reaction.label`, ctx);
  assertOptionalEnum(value.reaction.severity, ["mild", "moderate", "strong", "unknown"], `${path}.reaction.severity`, ctx);
  assertOptionalIsoDateTime(value.reaction.startedAt, `${path}.reaction.startedAt`, ctx);
  assertOptionalNonNegativeNumber(value.reaction.durationMinutes, `${path}.reaction.durationMinutes`, ctx);
  assertOptionalStringArray(value.reaction.observations, `${path}.reaction.observations`, ctx);
  assertOptionalStringArray(value.reaction.relatedEventIds, `${path}.reaction.relatedEventIds`, ctx);
}

function validateMedicationNote(value: Record<string, unknown>, path: string, ctx: ValidationContext): void {
  assertEventKeys(value, ["medication", "notes"], path, ctx);
  assertOptionalString(value.notes, `${path}.notes`, ctx);

  if (!isPlainObject(value.medication)) {
    ctx.issue(`${path}.medication`, "invalid_type", "medication must be an object.");
    return;
  }

  assertOnlyKeys(value.medication, ["name", "status", "takenAt", "dose"], `${path}.medication`, ctx);
  assertNonEmptyString(value.medication.name, `${path}.medication.name`, ctx);
  assertEnum(value.medication.status, ["taken", "planned", "skipped", "unknown"], `${path}.medication.status`, ctx);
  assertOptionalIsoDateTime(value.medication.takenAt, `${path}.medication.takenAt`, ctx);

  if (value.medication.dose !== undefined) {
    validateDose(value.medication.dose, `${path}.medication.dose`, ctx);
  }
}

function validateDose(value: unknown, path: string, ctx: ValidationContext): void {
  if (!isPlainObject(value)) {
    ctx.issue(path, "invalid_type", "dose must be an object.");
    return;
  }

  assertOnlyKeys(value, ["amount", "unit"], path, ctx);
  assertNonNegativeNumber(value.amount, `${path}.amount`, ctx);
  assertNonEmptyString(value.unit, `${path}.unit`, ctx);
}

function validateContextEvent(value: Record<string, unknown>, path: string, ctx: ValidationContext): void {
  assertEventKeys(value, ["context", "notes"], path, ctx);
  assertOptionalString(value.notes, `${path}.notes`, ctx);

  if (!isPlainObject(value.context)) {
    ctx.issue(`${path}.context`, "invalid_type", "context must be an object.");
    return;
  }

  assertOnlyKeys(value.context, ["category", "value", "unit", "startedAt", "endedAt", "notes"], `${path}.context`, ctx);
  assertEnum(
    value.context.category,
    ["sleep", "stress", "activity", "hydration", "environment", "other"],
    `${path}.context.category`,
    ctx
  );
  assertPrimitiveValue(value.context.value, `${path}.context.value`, ctx);
  assertOptionalString(value.context.unit, `${path}.context.unit`, ctx);
  assertOptionalIsoDateTime(value.context.startedAt, `${path}.context.startedAt`, ctx);
  assertOptionalIsoDateTime(value.context.endedAt, `${path}.context.endedAt`, ctx);
  assertOptionalString(value.context.notes, `${path}.context.notes`, ctx);
}

function validateSourceEvidence(value: Record<string, unknown>, path: string, ctx: ValidationContext): void {
  assertEventKeys(value, ["evidence", "notes"], path, ctx);
  assertOptionalString(value.notes, `${path}.notes`, ctx);

  if (!isPlainObject(value.evidence)) {
    ctx.issue(`${path}.evidence`, "invalid_type", "evidence must be an object.");
    return;
  }

  assertOnlyKeys(value.evidence, ["kind", "title", "capturedAt", "localPath", "checksum", "notes"], `${path}.evidence`, ctx);
  assertEnum(
    value.evidence.kind,
    ["receipt", "photo", "document", "device-reading", "lab-result", "other"],
    `${path}.evidence.kind`,
    ctx
  );
  assertNonEmptyString(value.evidence.title, `${path}.evidence.title`, ctx);
  assertOptionalIsoDateTime(value.evidence.capturedAt, `${path}.evidence.capturedAt`, ctx);
  assertOptionalLocalReference(value.evidence.localPath, `${path}.evidence.localPath`, ctx);
  assertOptionalString(value.evidence.checksum, `${path}.evidence.checksum`, ctx);
  assertOptionalString(value.evidence.notes, `${path}.evidence.notes`, ctx);
}

function validateReviewEvent(value: Record<string, unknown>, path: string, ctx: ValidationContext): void {
  assertEventKeys(value, ["review"], path, ctx);

  if (!isPlainObject(value.review)) {
    ctx.issue(`${path}.review`, "invalid_type", "review must be an object.");
    return;
  }

  assertOnlyKeys(value.review, ["status", "relatedEventIds", "reviewer", "summary", "notes"], `${path}.review`, ctx);
  assertEnum(value.review.status, ["needs-review", "reviewed", "dismissed"], `${path}.review.status`, ctx);
  assertOptionalStringArray(value.review.relatedEventIds, `${path}.review.relatedEventIds`, ctx);
  assertOptionalString(value.review.reviewer, `${path}.review.reviewer`, ctx);
  assertOptionalString(value.review.summary, `${path}.review.summary`, ctx);
  assertOptionalString(value.review.notes, `${path}.review.notes`, ctx);
  assertNeutralReviewCopy(value.review.summary, `${path}.review.summary`, ctx);
  assertNeutralReviewCopy(value.review.notes, `${path}.review.notes`, ctx);
}

function validateSourceRef(value: unknown, path: string, ctx: ValidationContext): void {
  if (!isPlainObject(value)) {
    ctx.issue(path, "invalid_type", "source must be an object.");
    return;
  }

  assertOnlyKeys(value, ["type", "label", "localPath", "uri", "checksum"], path, ctx);
  assertEnum(value.type, ["manual", "import", "device", "document", "other"], `${path}.type`, ctx);
  assertOptionalString(value.label, `${path}.label`, ctx);
  assertOptionalLocalReference(value.localPath, `${path}.localPath`, ctx);
  assertOptionalLocalReference(value.uri, `${path}.uri`, ctx);
  assertOptionalString(value.checksum, `${path}.checksum`, ctx);
}

function validateSubjectRef(value: unknown, path: string, ctx: ValidationContext): void {
  if (!isPlainObject(value)) {
    ctx.issue(path, "invalid_type", "subject must be an object.");
    return;
  }

  assertOnlyKeys(value, ["personId", "displayName", "email", "phone", "dateOfBirth", "externalId", "address", "notes"], path, ctx);
  assertOptionalString(value.personId, `${path}.personId`, ctx);
  assertOptionalString(value.displayName, `${path}.displayName`, ctx);
  assertOptionalString(value.email, `${path}.email`, ctx);
  assertOptionalString(value.phone, `${path}.phone`, ctx);
  assertOptionalDate(value.dateOfBirth, `${path}.dateOfBirth`, ctx);
  assertOptionalString(value.externalId, `${path}.externalId`, ctx);
  assertOptionalString(value.address, `${path}.address`, ctx);
  assertOptionalString(value.notes, `${path}.notes`, ctx);
}

function assertEventKeys(value: Record<string, unknown>, extraKeys: string[], path: string, ctx: ValidationContext): void {
  assertOnlyKeys(value, [...BASE_EVENT_KEYS, ...extraKeys], path, ctx);
}

function assertOnlyKeys(value: Record<string, unknown>, allowedKeys: Iterable<string>, path: string, ctx: ValidationContext): void {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      ctx.issue(`${path}.${key}`, "unknown_key", `Unknown key '${key}'.`);
    }
  }
}

function assertLiteral(value: unknown, expected: string, path: string, ctx: ValidationContext): void {
  if (value !== expected) {
    ctx.issue(path, "invalid_literal", `Value must be '${expected}'.`);
  }
}

function assertOptionalLiteral(value: unknown, expected: string, path: string, ctx: ValidationContext): void {
  if (value !== undefined) {
    assertLiteral(value, expected, path, ctx);
  }
}

function assertEnum(value: unknown, allowed: readonly string[], path: string, ctx: ValidationContext): void {
  if (typeof value !== "string" || !allowed.includes(value)) {
    ctx.issue(path, "invalid_enum", `Value must be one of: ${allowed.join(", ")}.`);
  }
}

function assertOptionalEnum(value: unknown, allowed: readonly string[], path: string, ctx: ValidationContext): void {
  if (value !== undefined) {
    assertEnum(value, allowed, path, ctx);
  }
}

function assertNonEmptyString(value: unknown, path: string, ctx: ValidationContext): void {
  if (typeof value !== "string" || value.trim() === "") {
    ctx.issue(path, "invalid_string", "Value must be a non-empty string.");
  }
}

function assertOptionalString(value: unknown, path: string, ctx: ValidationContext): void {
  if (value !== undefined && typeof value !== "string") {
    ctx.issue(path, "invalid_string", "Value must be a string.");
  }
}

function assertOptionalStringArray(value: unknown, path: string, ctx: ValidationContext): void {
  if (value === undefined) {
    return;
  }

  if (!Array.isArray(value)) {
    ctx.issue(path, "invalid_type", "Value must be an array of strings.");
    return;
  }

  value.forEach((item, index) => assertNonEmptyString(item, `${path}[${index}]`, ctx));
}

function assertIsoDateTime(value: unknown, path: string, ctx: ValidationContext): void {
  if (typeof value !== "string" || !isIsoDateTime(value)) {
    ctx.issue(path, "invalid_datetime", "Value must be an ISO 8601 date-time string.");
  }
}

function assertOptionalIsoDateTime(value: unknown, path: string, ctx: ValidationContext): void {
  if (value !== undefined) {
    assertIsoDateTime(value, path, ctx);
  }
}

function assertOptionalDate(value: unknown, path: string, ctx: ValidationContext): void {
  if (value === undefined) {
    return;
  }

  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    ctx.issue(path, "invalid_date", "Value must be an ISO 8601 date string in YYYY-MM-DD format.");
  }
}

function assertNonNegativeNumber(value: unknown, path: string, ctx: ValidationContext): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    ctx.issue(path, "invalid_number", "Value must be a non-negative finite number.");
  }
}

function assertOptionalNonNegativeNumber(value: unknown, path: string, ctx: ValidationContext): void {
  if (value !== undefined) {
    assertNonNegativeNumber(value, path, ctx);
  }
}

function assertOptionalFiniteNumber(value: unknown, path: string, ctx: ValidationContext): void {
  if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value))) {
    ctx.issue(path, "invalid_number", "Value must be a finite number.");
  }
}

function assertPrimitiveValue(value: unknown, path: string, ctx: ValidationContext): void {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    ctx.issue(path, "invalid_value", "Value must be a string, number, or boolean.");
  }

  if (typeof value === "number" && !Number.isFinite(value)) {
    ctx.issue(path, "invalid_number", "Value must be a finite number.");
  }
}

function assertOptionalLocalReference(value: unknown, path: string, ctx: ValidationContext): void {
  if (value === undefined) {
    return;
  }

  if (typeof value !== "string") {
    ctx.issue(path, "invalid_string", "Value must be a string.");
    return;
  }

  if (/^https?:\/\//i.test(value)) {
    ctx.issue(path, "remote_reference", "Remote HTTP(S) references are not allowed in this local-only schema.");
  }
}

function assertNeutralReviewCopy(value: unknown, path: string, ctx: ValidationContext): void {
  if (typeof value !== "string") {
    return;
  }

  const match = UNSAFE_MEDICAL_COPY.find((pattern) => pattern.test(value));
  if (match) {
    ctx.issue(
      path,
      "unsafe_medical_copy",
      "Review copy must stay descriptive and avoid causality, diagnosis, treatment, or safety recommendations."
    );
  }
}

function isHealthEventType(value: unknown): value is HealthEventType {
  return typeof value === "string" && (EVENT_TYPES as readonly string[]).includes(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIsoDateTime(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));
}

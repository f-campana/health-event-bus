import type { HealthEvent } from "./events";

const CSV_COLUMNS = ["eventId", "type", "recordedAt", "primaryLabel", "detailCount", "tags"] as const;

export function eventsToJsonl(events: HealthEvent[]): string {
  return `${events.map((event) => JSON.stringify(event)).join("\n")}\n`;
}

export function eventsToCsv(events: HealthEvent[]): string {
  const rows = events.map((event) => [
    event.eventId,
    event.type,
    event.recordedAt,
    primaryLabel(event),
    String(detailCount(event)),
    event.tags?.join("|") ?? ""
  ]);

  return `${[CSV_COLUMNS, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n")}\n`;
}

export function primaryLabel(event: HealthEvent): string {
  switch (event.type) {
    case "MealEvent":
      return event.meal.name ?? event.meal.items.map((item) => item.name).join("; ");
    case "ReactionNote":
      return event.reaction.label;
    case "MedicationNote":
      return event.medication.name;
    case "ContextEvent":
      return `${event.context.category}:${String(event.context.value)}${event.context.unit ? ` ${event.context.unit}` : ""}`;
    case "SourceEvidence":
      return event.evidence.title;
    case "ReviewEvent":
      return event.review.status;
  }
}

function detailCount(event: HealthEvent): number {
  switch (event.type) {
    case "MealEvent":
      return event.meal.items.length;
    case "ReactionNote":
      return event.reaction.observations?.length ?? 0;
    case "MedicationNote":
      return event.medication.dose ? 1 : 0;
    case "ContextEvent":
      return 1;
    case "SourceEvidence":
      return event.evidence.localPath ? 1 : 0;
    case "ReviewEvent":
      return event.review.relatedEventIds?.length ?? 0;
  }
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll("\"", "\"\"")}"`;
  }
  return value;
}

import type { HealthEvent } from "./events";

const CSV_COLUMNS = ["eventId", "type", "recordedAt", "primaryLabel", "detailCount", "tags"] as const;
const MEAL_ITEM_CSV_COLUMNS = [
  "eventId",
  "type",
  "recordedAt",
  "mealName",
  "itemIndex",
  "itemName",
  "quantity",
  "unit",
  "brand",
  "preparation",
  "ingredients",
  "tags"
] as const;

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

export function eventsToMealItemCsv(events: HealthEvent[]): string {
  const rows = events.flatMap((event) => {
    if (event.type !== "MealEvent") {
      return [];
    }

    return event.meal.items.map((item, index) => [
      event.eventId,
      event.type,
      event.recordedAt,
      event.meal.name ?? "",
      String(index + 1),
      item.name,
      item.quantity === undefined ? "" : String(item.quantity),
      item.unit ?? "",
      item.brand ?? "",
      item.preparation ?? "",
      item.ingredients?.join("|") ?? "",
      event.tags?.join("|") ?? ""
    ]);
  });

  return `${[MEAL_ITEM_CSV_COLUMNS, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n")}\n`;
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

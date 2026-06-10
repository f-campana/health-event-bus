import type { HealthEvent, HealthEventType } from "./events";

export interface EventSummary {
  schemaVersion: string;
  generatedAt: string;
  totalEvents: number;
  countsByType: Record<HealthEventType, number>;
  recordedAt: {
    first: string | null;
    last: string | null;
  };
  tags: Record<string, number>;
  meals: {
    eventCount: number;
    itemCount: number;
  };
  reactions: {
    eventCount: number;
    severityCounts: Record<string, number>;
  };
  medications: {
    eventCount: number;
    statusCounts: Record<string, number>;
  };
  context: {
    categoryCounts: Record<string, number>;
  };
  sourceEvidence: {
    kindCounts: Record<string, number>;
  };
  reviews: {
    statusCounts: Record<string, number>;
  };
  boundary: string;
}

const EVENT_TYPE_ORDER: HealthEventType[] = [
  "MealEvent",
  "ReactionNote",
  "MedicationNote",
  "ContextEvent",
  "SourceEvidence",
  "ReviewEvent"
];

export function summarizeEvents(events: HealthEvent[], now: Date = new Date()): EventSummary {
  const recordedAtValues = events.map((event) => event.recordedAt).sort();

  const summary: EventSummary = {
    schemaVersion: "1.0.0",
    generatedAt: now.toISOString(),
    totalEvents: events.length,
    countsByType: zeroCounts(EVENT_TYPE_ORDER),
    recordedAt: {
      first: recordedAtValues[0] ?? null,
      last: recordedAtValues.at(-1) ?? null
    },
    tags: {},
    meals: {
      eventCount: 0,
      itemCount: 0
    },
    reactions: {
      eventCount: 0,
      severityCounts: {}
    },
    medications: {
      eventCount: 0,
      statusCounts: {}
    },
    context: {
      categoryCounts: {}
    },
    sourceEvidence: {
      kindCounts: {}
    },
    reviews: {
      statusCounts: {}
    },
    boundary: "Descriptive counts only. No causality, diagnosis, treatment, or safety inference is generated."
  };

  for (const event of events) {
    summary.countsByType[event.type] += 1;
    for (const tag of event.tags ?? []) {
      increment(summary.tags, tag);
    }

    switch (event.type) {
      case "MealEvent":
        summary.meals.eventCount += 1;
        summary.meals.itemCount += event.meal.items.length;
        break;
      case "ReactionNote":
        summary.reactions.eventCount += 1;
        increment(summary.reactions.severityCounts, event.reaction.severity ?? "unspecified");
        break;
      case "MedicationNote":
        summary.medications.eventCount += 1;
        increment(summary.medications.statusCounts, event.medication.status);
        break;
      case "ContextEvent":
        increment(summary.context.categoryCounts, event.context.category);
        break;
      case "SourceEvidence":
        increment(summary.sourceEvidence.kindCounts, event.evidence.kind);
        break;
      case "ReviewEvent":
        increment(summary.reviews.statusCounts, event.review.status);
        break;
    }
  }

  return summary;
}

function zeroCounts<T extends string>(keys: readonly T[]): Record<T, number> {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<T, number>;
}

function increment(counts: Record<string, number>, key: string): void {
  counts[key] = (counts[key] ?? 0) + 1;
}

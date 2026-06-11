#!/usr/bin/env node
import { eventsToCsv, eventsToJsonl, eventsToMealItemCsv } from "./export";
import { formatValidationIssues, validateHealthDocument } from "./events";
import { messageFromError, readJsonFile, writeJsonFile, writeTextFile } from "./io";
import { redactDocument } from "./redact";
import { getHealthEventJsonSchema } from "./schema";
import { summarizeEvents } from "./summary";

interface ParsedArgs {
  command?: string;
  file?: string;
  options: Record<string, string | boolean>;
}

const VERSION = "0.1.0";

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  const parsed = parseArgs(argv);

  if (parsed.options.help || parsed.command === "help") {
    printHelp();
    return 0;
  }

  if (!parsed.command) {
    printHelp();
    return 1;
  }

  if (parsed.command === "version" || parsed.options.version) {
    console.log(VERSION);
    return 0;
  }

  try {
    switch (parsed.command) {
      case "validate":
        return await runValidate(parsed);
      case "redact":
        return await runRedact(parsed);
      case "export":
        return await runExport(parsed);
      case "schema":
        return await runSchema(parsed);
      case "summarize":
        return await runSummarize(parsed);
      default:
        throw new Error(`Unknown command '${parsed.command}'.`);
    }
  } catch (error) {
    console.error(messageFromError(error));
    return 1;
  }
}

function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const options: Record<string, string | boolean> = {};

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg.startsWith("--")) {
      const [rawKey, inlineValue] = arg.slice(2).split("=", 2);
      const key = normalizeOption(rawKey);
      if (inlineValue !== undefined) {
        options[key] = inlineValue;
      } else if (["out", "format"].includes(key)) {
        const next = argv[index + 1];
        if (!next || next.startsWith("--")) {
          throw new Error(`Missing value for --${rawKey}.`);
        }
        options[key] = next;
        index += 1;
      } else {
        options[key] = true;
      }
    } else {
      positionals.push(arg);
    }
  }

  return {
    command: positionals[0],
    file: positionals[1],
    options
  };
}

async function runValidate(parsed: ParsedArgs): Promise<number> {
  const input = await readInput(parsed);
  const validation = validateHealthDocument(input);

  if (!validation.ok) {
    console.error(formatValidationIssues(validation.issues));
    return 1;
  }

  const payload = {
    ok: true,
    kind: validation.kind,
    eventCount: validation.events.length
  };

  if (parsed.options.json) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(`Valid health-event document: ${payload.eventCount} event(s).`);
  }

  return 0;
}

async function runRedact(parsed: ParsedArgs): Promise<number> {
  const outputPath = stringOption(parsed, "out");
  if (!outputPath) {
    throw new Error("redact requires --out <path>.");
  }

  const input = await readInput(parsed);
  assertValid(input);

  const result = redactDocument(input, {
    stripFreeText: Boolean(parsed.options.stripFreeText || parsed.options.removeFreeText)
  });

  await writeJsonFile(outputPath, result.document);
  console.log(
    `Wrote redacted document to ${outputPath} (${result.stats.removedIdentifierFields} identifier field(s), ` +
      `${result.stats.removedFreeTextFields} free-text field(s), ${result.stats.scrubbedStringValues} inline value(s)).`
  );
  return 0;
}

async function runExport(parsed: ParsedArgs): Promise<number> {
  const format = stringOption(parsed, "format");
  const outputPath = stringOption(parsed, "out");
  if (!format || !["csv", "csv-items", "jsonl"].includes(format)) {
    throw new Error("export requires --format csv|csv-items|jsonl.");
  }

  if (!outputPath) {
    throw new Error("export requires --out <path>.");
  }

  const input = await readInput(parsed);
  const validation = assertValid(input);
  let content: string;
  switch (format) {
    case "csv":
      content = eventsToCsv(validation.events);
      break;
    case "csv-items":
      content = eventsToMealItemCsv(validation.events);
      break;
    default:
      content = eventsToJsonl(validation.events);
      break;
  }
  await writeTextFile(outputPath, content);
  console.log(`Wrote ${format} export for ${validation.events.length} event(s) to ${outputPath}.`);
  return 0;
}

async function runSchema(parsed: ParsedArgs): Promise<number> {
  const outputPath = stringOption(parsed, "out");
  const schema = getHealthEventJsonSchema();

  if (outputPath) {
    await writeJsonFile(outputPath, schema);
    console.log(`Wrote JSON Schema to ${outputPath}.`);
  } else {
    console.log(JSON.stringify(schema, null, 2));
  }

  return 0;
}

async function runSummarize(parsed: ParsedArgs): Promise<number> {
  const input = await readInput(parsed);
  const validation = assertValid(input);
  const summary = summarizeEvents(validation.events);

  if (parsed.options.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`Events: ${summary.totalEvents}`);
    console.log(`First recorded: ${summary.recordedAt.first ?? "n/a"}`);
    console.log(`Last recorded: ${summary.recordedAt.last ?? "n/a"}`);
  }

  return 0;
}

async function readInput(parsed: ParsedArgs): Promise<unknown> {
  if (!parsed.file) {
    throw new Error(`${parsed.command ?? "command"} requires a JSON file path.`);
  }

  return readJsonFile(parsed.file);
}

function assertValid(input: unknown): ReturnType<typeof validateHealthDocument> {
  const validation = validateHealthDocument(input);
  if (!validation.ok) {
    throw new Error(formatValidationIssues(validation.issues));
  }
  return validation;
}

function stringOption(parsed: ParsedArgs, name: string): string | undefined {
  const value = parsed.options[name];
  return typeof value === "string" ? value : undefined;
}

function normalizeOption(value: string): string {
  return value.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function printHelp(): void {
  console.log(`health-event ${VERSION}

Usage:
  health-event validate <file.json> [--json]
  health-event redact <file.json> --out <redacted.json> [--strip-free-text]
  health-event export <file.json> --format csv|csv-items|jsonl --out <events.csv>
  health-event schema [--out schema.json]
  health-event summarize <file.json> [--json]

Local-only CLI for health-adjacent event records. Output is descriptive and does not infer causes, diagnoses, treatments, or safety guidance.`);
}

if (require.main === module) {
  main().then((code) => {
    process.exitCode = code;
  });
}

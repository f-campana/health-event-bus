import { readFile, writeFile } from "node:fs/promises";

export async function readJsonFile(path: string): Promise<unknown> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (error) {
    throw new Error(`Unable to read '${path}': ${messageFromError(error)}`);
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch (error) {
    throw new Error(`Unable to parse JSON in '${path}': ${messageFromError(error)}`);
  }
}

export async function writeTextFile(path: string, content: string): Promise<void> {
  try {
    await writeFile(path, content, "utf8");
  } catch (error) {
    throw new Error(`Unable to write '${path}': ${messageFromError(error)}`);
  }
}

export async function writeJsonFile(path: string, value: unknown): Promise<void> {
  await writeTextFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

export function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

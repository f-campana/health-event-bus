import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixturePath = join(repoRoot, "fixtures", "valid-events.json");
const outputDir = join(repoRoot, "examples");

const bundle = JSON.parse(await readFile(fixturePath, "utf8"));

await mkdir(outputDir, { recursive: true });
await writeJson(join(outputDir, "export-bundle.json"), bundle);

for (const event of bundle.events) {
  await writeJson(join(outputDir, `${toKebabCase(event.type)}.json`), event);
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function toKebabCase(value) {
  return value.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
}

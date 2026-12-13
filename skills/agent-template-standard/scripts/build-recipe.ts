/**
 * Build recipe.json from a template folder.
 *
 * The markdown files are the source of truth. recipe.json is a build output, so a
 * check fails when the file is missing or differs. The JSON shape is the portable
 * profile / memory / skills / routines document described by recipe.schema.json.
 *
 *   tsx build-recipe.ts <template-dir>            print JSON
 *   tsx build-recipe.ts <template-dir> --write    write recipe.json
 *   tsx build-recipe.ts <template-dir> --check    exit 1 on drift
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  isDirectRun,
  loadJson,
  numberedItems,
  oneLine,
  positionalArg,
  readText,
  sections,
  splitFrontmatter,
  type Recipe,
} from "./common.ts";

interface TemplateMeta {
  name?: unknown;
  description?: unknown;
  skills?: unknown;
  avatar?: unknown;
}

function asMeta(value: unknown): TemplateMeta | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  return value as TemplateMeta;
}

export function buildRecipe(root: string): Recipe {
  const loaded = loadJson(path.join(root, "template.json"));
  const meta = asMeta(loaded.value);
  if (loaded.error || meta === null) {
    throw new Error(loaded.error ?? "template.json must be an object");
  }

  const persona = readText(path.join(root, "persona.md")) ?? "";
  const personaBody = persona
    .split("\n")
    .filter((line) => !line.startsWith("# "))
    .join("\n")
    .trim();
  const scope = readText(path.join(root, "scope.md")) ?? "";
  const rules = numberedItems(sections(scope).get("Hard rules") ?? "");

  const memory: Recipe["memory"] = [];
  if (personaBody) memory.push({ kind: "profile", content: oneLine(personaBody) });
  for (const rule of rules) memory.push({ kind: "profile", content: rule });

  const skills: Recipe["skills"] = [];
  const skillIds = Array.isArray(meta.skills) ? meta.skills : [];
  for (const skillId of skillIds) {
    if (typeof skillId !== "string") continue;
    const text = readText(path.join(root, "skills", skillId, "SKILL.md")) ?? "";
    const { data, body } = splitFrontmatter(text);
    if (data === null) continue;
    skills.push({
      name: data.name || skillId,
      description: data.description ?? "",
      content: body.trim(),
    });
  }

  const routines: Recipe["routines"] = [];
  const routineText = readText(path.join(root, "routines.md")) ?? "";
  for (const [heading, body] of sections(routineText)) {
    const fields = new Map<string, string>();
    for (const line of body.split("\n")) {
      for (const key of ["Slug", "Schedule", "Job", "Nothing to report"]) {
        if (line.startsWith(`${key}:`)) {
          fields.set(key, line.slice(key.length + 1).trim());
          break;
        }
      }
    }
    const slug = fields.get("Slug");
    if (!slug) continue;
    const schedule = fields.get("Schedule") ?? "on request";
    const job = fields.get("Job") ?? "";
    let content = `Run ${schedule}. ${job}`.trim();
    const empty = fields.get("Nothing to report");
    if (empty) content += ` If nothing changed, reply with one line: ${empty}`;
    routines.push({
      name: heading,
      slug,
      description: (job || heading).slice(0, 160),
      content,
    });
  }

  const profile: Recipe["profile"] = {
    name: typeof meta.name === "string" ? meta.name : "",
    description: typeof meta.description === "string" ? meta.description : "",
  };
  const avatar =
    meta.avatar !== null && typeof meta.avatar === "object" && !Array.isArray(meta.avatar)
      ? (meta.avatar as Record<string, unknown>)
      : {};
  if (typeof avatar.color === "string" && avatar.color) profile.avatarColor = avatar.color;
  if (typeof avatar.shape === "string" && avatar.shape) profile.avatarShape = avatar.shape;

  const recipe: Recipe = { profile, memory, skills, routines, plugins: [] };
  if (skills.some((skill) => skill.name === "getting-started")) {
    recipe.gettingStarted = { skill: "getting-started" };
  }
  return recipe;
}

export function renderRecipe(root: string): string {
  return `${JSON.stringify(buildRecipe(root), null, 2)}\n`;
}

export type RecipeMode = "print" | "write" | "check";

export function recipeMode(argv: string[]): RecipeMode {
  if (argv.includes("--write")) return "write";
  if (argv.includes("--check")) return "check";
  return "print";
}

export function runBuildRecipe(root: string, mode: RecipeMode): { code: number; stdout: string; stderr: string } {
  const text = renderRecipe(root);
  const target = path.join(root, "recipe.json");
  if (mode === "write") {
    fs.writeFileSync(target, text, "utf8");
    return { code: 0, stdout: `wrote ${target}\n`, stderr: "" };
  }
  if (mode === "check") {
    if (readText(target) !== text) {
      return {
        code: 1,
        stdout: "",
        stderr: `error: ${target} is missing or differs from the folder. Run with --write.\n`,
      };
    }
    return { code: 0, stdout: "ok: recipe.json matches the template folder\n", stderr: "" };
  }
  return { code: 0, stdout: text, stderr: "" };
}

function main(argv: string[]): number {
  const target = positionalArg(argv);
  if (!target) {
    console.log("usage: build-recipe.ts <template-dir> [--write|--check]");
    return 2;
  }
  const root = path.resolve(target);
  try {
    const result = runBuildRecipe(root, recipeMode(argv));
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    return result.code;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`error: ${message}`);
    return 1;
  }
}

if (isDirectRun(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}

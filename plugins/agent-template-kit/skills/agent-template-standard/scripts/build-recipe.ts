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
    const skillDir = path.join(root, "skills", skillId);
    const text = readText(path.join(skillDir, "SKILL.md")) ?? "";
    const { data, body } = splitFrontmatter(text);
    if (data === null) continue;
    const files = collectSkillFiles(skillDir, body);
    const skill: Recipe["skills"][number] = {
      name: data.name || skillId,
      description: data.description ?? "",
      content: skillContent(body, files),
    };
    if (files.length > 0) skill.files = files;
    skills.push(skill);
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

const MARKDOWN_LINK = /\[[^\]]*\]\(([^)\s]+)/g;
const BACKTICK_PATH = /`([^`\n]+)`/g;

function helperRef(raw: string): string | null {
  let target = raw.split("#", 1)[0]?.trim() ?? "";
  if (target.startsWith("<") && target.endsWith(">")) target = target.slice(1, -1);
  if (!target || target.startsWith("#")) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) return null;
  if (target.startsWith("/") || target.includes("\\") || target.split("/").includes("..")) return null;
  target = target.replace(/^\.\//, "");
  if (!target || target === "SKILL.md") return null;
  return target;
}

function helperRefs(text: string): string[] {
  const found = new Set<string>();
  MARKDOWN_LINK.lastIndex = 0;
  BACKTICK_PATH.lastIndex = 0;
  for (const match of text.matchAll(MARKDOWN_LINK)) {
    const ref = helperRef(match[1] ?? "");
    if (ref) found.add(ref);
  }
  for (const match of text.matchAll(BACKTICK_PATH)) {
    const token = (match[1] ?? "").trim();
    if (!token.includes("/") && !/\.[A-Za-z0-9]+$/.test(token)) continue;
    const ref = helperRef(token);
    if (ref) found.add(ref);
  }
  return [...found];
}

function insideSkill(skillDir: string, relativePath: string): string | null {
  const full = path.resolve(skillDir, ...relativePath.split("/"));
  const relative = path.relative(skillDir, full);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return full;
}

function skillRelative(skillDir: string, fromDir: string, raw: string): string | null {
  const ref = helperRef(raw);
  if (!ref) return null;
  const full = path.resolve(fromDir, ...ref.split("/"));
  const relative = path.relative(skillDir, full);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return relative.split(path.sep).join("/");
}

/** Linked helper files, including files those helpers link, in path order. */
export function collectSkillFiles(skillDir: string, skillBody: string): Array<{ path: string; content: string }> {
  const pending = helperRefs(skillBody).map((raw) => ({ fromDir: skillDir, raw }));
  const seen = new Set<string>();
  const files: Array<{ path: string; content: string }> = [];
  while (pending.length > 0) {
    const next = pending.shift();
    if (!next) continue;
    const relativePath = skillRelative(skillDir, next.fromDir, next.raw);
    if (!relativePath || seen.has(relativePath)) continue;
    seen.add(relativePath);
    const full = insideSkill(skillDir, relativePath);
    if (!full) continue;
    let info: fs.Stats;
    try {
      info = fs.lstatSync(full);
    } catch {
      continue;
    }
    if (info.isSymbolicLink() || !info.isFile()) continue;
    const content = readText(full);
    if (content === null || !content.trim()) continue;
    const trimmed = content.trim();
    files.push({ path: relativePath, content: trimmed });
    const fromDir = path.dirname(full);
    for (const linked of helperRefs(trimmed)) {
      pending.push({ fromDir, raw: linked });
    }
  }
  files.sort((left, right) => left.path.localeCompare(right.path));
  return files;
}

function skillContent(body: string, files: Array<{ path: string; content: string }>): string {
  const trimmed = body.trim();
  if (files.length === 0) return trimmed;
  const blocks = files.map(
    (file) =>
      `Save this as ${file.path} next to the skill, then read it when the instructions link that path:\n\n${file.content}`,
  );
  return [trimmed, "", "Linked helper files are part of this skill.", "", ...blocks].join("\n").trim();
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

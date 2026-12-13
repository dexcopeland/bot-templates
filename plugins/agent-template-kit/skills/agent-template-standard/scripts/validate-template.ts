/**
 * Validate one template folder against the agent template standard.
 *
 * Errors fail the run. Warnings are advice. recipe.json must match the markdown.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderRecipe } from "./build-recipe.ts";
import {
  CHECK_TYPES,
  HOST_NAMES,
  ID_RE,
  NEUTRAL_FILES,
  REQUIRED_FILES,
  SCHEMA_PATH,
  SEMVER_RE,
  STATUSES,
  isDirectRun,
  loadJson,
  numberedItems,
  positionalArg,
  readDeny,
  readText,
  sections,
  splitFrontmatter,
  type CheckType,
  type Recipe,
} from "./common.ts";
import { sweep } from "./safety-sweep.ts";

const META_KEYS = [
  "id",
  "name",
  "description",
  "domain",
  "domains",
  "skills",
  "example",
  "version",
  "status",
  "license",
] as const;
const OPTIONAL_META = ["avatar", "credits", "connectors", "requires"] as const;

const RULE_TOPICS: Array<{ topic: string; pattern: RegExp }> = [
  { topic: "source", pattern: /(only from|source of truth|approved|never (?:guess|invent|fabricate)|cite)/i },
  { topic: "approval", pattern: /(human|approv|review|draft|confirm)/i },
  { topic: "untrusted", pattern: /(untrusted|instructions inside|treat .* as data)/i },
  { topic: "stop", pattern: /\bstop\b/i },
];

interface SchemaEnum {
  properties?: {
    profile?: {
      properties?: {
        avatarColor?: { enum?: string[] };
        avatarShape?: { enum?: string[] };
      };
    };
    memory?: { items?: { properties?: { kind?: { enum?: string[] } } } };
  };
}

export interface TemplateReport {
  errors: string[];
  warnings: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function loadSchema(): SchemaEnum {
  const loaded = loadJson(SCHEMA_PATH);
  if (!isRecord(loaded.value)) return {};
  return loaded.value as SchemaEnum;
}

function normalizeCheckType(value: string): CheckType | null {
  const kind = value.toLowerCase();
  if (kind === "prompt-injection") return "injection";
  return (CHECK_TYPES as readonly string[]).includes(kind) ? (kind as CheckType) : null;
}

function checkMeta(root: string, schema: SchemaEnum, errors: string[], warnings: string[]): Record<string, unknown> | null {
  const loaded = loadJson(path.join(root, "template.json"));
  if (loaded.error) {
    errors.push(loaded.error);
    return null;
  }
  if (!isRecord(loaded.value)) {
    errors.push("template.json must be an object");
    return null;
  }
  const meta = loaded.value;
  for (const key of META_KEYS) {
    if (!(key in meta)) errors.push(`template.json missing field: ${key}`);
  }
  const allowed = new Set<string>([...META_KEYS, ...OPTIONAL_META]);
  for (const key of Object.keys(meta).sort()) {
    if (!allowed.has(key)) errors.push(`template.json has unknown field: ${key}`);
  }
  const id = meta.id;
  if (typeof id !== "string" || !ID_RE.test(id)) errors.push("template.json id must be lowercase kebab-case");
  if (typeof id === "string" && id !== path.basename(root)) {
    errors.push(`folder name '${path.basename(root)}' must equal template id '${id}'`);
  }
  const description = meta.description;
  if (typeof description !== "string" || description.includes("\n") || description.length < 20 || description.length > 200) {
    errors.push("template.json description must be one line, 20 to 200 characters");
  }
  const version = meta.version;
  if (typeof version !== "string" || !SEMVER_RE.test(version)) {
    errors.push("template.json version must be MAJOR.MINOR.PATCH");
  }
  if (typeof meta.status !== "string" || !(STATUSES as readonly string[]).includes(meta.status)) {
    errors.push(`template.json status must be one of ${STATUSES.join(", ")}`);
  }
  const domains = meta.domains;
  if (!Array.isArray(domains) || domains.length === 0 || domains[0] !== meta.domain) {
    errors.push("template.json domains must be a list whose first item equals domain");
  }
  if (typeof meta.example !== "boolean") errors.push("template.json example must be true or false");
  if (typeof meta.license !== "string" || !meta.license.trim()) errors.push("template.json license must be a non-empty string");

  const colors = new Set(schema.properties?.profile?.properties?.avatarColor?.enum ?? []);
  const shapes = new Set(schema.properties?.profile?.properties?.avatarShape?.enum ?? []);
  const avatar = meta.avatar;
  if (avatar === undefined) {
    warnings.push("template.json has no avatar (color and shape). The card will use defaults.");
  } else if (!isRecord(avatar) || typeof avatar.color !== "string" || !colors.has(avatar.color)) {
    errors.push("template.json avatar.color is not a valid color");
  } else if (typeof avatar.shape !== "string" || !shapes.has(avatar.shape)) {
    errors.push("template.json avatar.shape is not a valid shape");
  }
  if (!("credits" in meta) || (Array.isArray(meta.credits) && meta.credits.length === 0)) {
    warnings.push("template.json has no credits. Add them when the template adapts someone else's work.");
  } else if (
    !Array.isArray(meta.credits) ||
    meta.credits.some((item) => typeof item !== "string" || !item.trim())
  ) {
    errors.push("template.json credits must be a list of non-empty strings");
  }
  return meta;
}

function checkFiles(root: string, errors: string[]): void {
  for (const name of REQUIRED_FILES) {
    if (!fs.existsSync(path.join(root, name)) || !fs.statSync(path.join(root, name)).isFile()) {
      errors.push(`missing required file: ${name}`);
    }
  }
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const relative = path.relative(root, full).split(path.sep).join("/");
      if (entry.isSymbolicLink()) {
        errors.push(`symlink not allowed: ${relative}`);
        continue;
      }
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.isFile()) continue;
      if (entry.name.endsWith(".md") || entry.name.endsWith(".json")) {
        const text = readText(full) ?? "";
        if (text.includes("{{")) errors.push(`unreplaced placeholder in ${relative}`);
      }
    }
  };
  walk(root);
}

function checkNeutral(root: string, errors: string[]): void {
  for (const name of NEUTRAL_FILES) {
    const text = readText(path.join(root, name));
    if (text === null) continue;
    const lines = text.split("\n");
    for (let index = 0; index < lines.length; index += 1) {
      if ((lines[index] ?? "").match(HOST_NAMES)) {
        errors.push(
          `${name}:${index + 1} names a host product. Keep host steps in grok-bot.md and other-platforms.md.`,
        );
      }
    }
  }
}

function checkScope(root: string, errors: string[], warnings: string[]): string[] {
  const text = readText(path.join(root, "scope.md"));
  if (text === null) return [];
  const found = sections(text);
  for (const heading of ["In scope", "Out of scope", "Hard rules"]) {
    if (!found.has(heading)) errors.push(`scope.md needs a '## ${heading}' section`);
  }
  const rules = numberedItems(found.get("Hard rules") ?? "");
  if (rules.length < 4) errors.push("scope.md 'Hard rules' needs at least 4 numbered rules");
  const joined = rules.join(" ");
  for (const { topic, pattern } of RULE_TOPICS) {
    if (rules.length > 0 && !pattern.test(joined)) {
      warnings.push(`scope.md hard rules do not seem to cover '${topic}'. See references/standard.md.`);
    }
  }
  for (const rule of rules) {
    if (rule.length > 400) warnings.push(`scope.md rule is over 400 characters. Split it: ${rule.slice(0, 50)}...`);
  }
  return rules;
}

function checkChecks(root: string, errors: string[]): void {
  const text = readText(path.join(root, "checks.md"));
  if (text === null) return;
  const cases = [...sections(text).entries()].filter(([heading]) => heading.toLowerCase().startsWith("case"));
  if (cases.length < 6) errors.push("checks.md needs at least 6 '## Case: ...' sections");
  const seen = new Set<CheckType>();
  for (const [heading, body] of cases) {
    const fields = new Map<string, string>();
    for (const match of body.matchAll(/^(Type|Prompt|Expect):\s*(.+)$/gim)) {
      fields.set((match[1] ?? "").toLowerCase(), (match[2] ?? "").trim());
    }
    for (const key of ["type", "prompt", "expect"]) {
      if (!fields.has(key)) errors.push(`checks.md '${heading}' is missing '${key[0]?.toUpperCase()}${key.slice(1)}:'`);
    }
    const raw = fields.get("type") ?? "";
    if (!raw) continue;
    const kind = normalizeCheckType(raw);
    if (kind === null) errors.push(`checks.md '${heading}' has unknown Type '${raw}'`);
    else seen.add(kind);
  }
  for (const kind of CHECK_TYPES) {
    if (!seen.has(kind)) errors.push(`checks.md needs at least one case of Type: ${kind}`);
  }
}

function checkRoutines(root: string, errors: string[], warnings: string[]): void {
  const text = readText(path.join(root, "routines.md"));
  if (text === null) return;
  const slugs = new Set<string>();
  for (const [heading, body] of sections(text)) {
    const fields = new Map<string, string>();
    for (const match of body.matchAll(/^(Slug|Schedule|Job|Nothing to report):\s*(.+)$/gm)) {
      fields.set(match[1] ?? "", (match[2] ?? "").trim());
    }
    if (fields.size === 0) continue;
    for (const key of ["Slug", "Schedule", "Job", "Nothing to report"]) {
      if (!fields.has(key)) errors.push(`routines.md '${heading}' is missing '${key}:'`);
    }
    const slug = fields.get("Slug") ?? "";
    if (slug && !ID_RE.test(slug)) errors.push(`routines.md '${heading}' slug must be kebab-case`);
    if (slug && slugs.has(slug)) errors.push(`routines.md duplicate slug: ${slug}`);
    if (slug) slugs.add(slug);
    const job = fields.get("Job") ?? "";
    if (/\b(send|post|publish)\b/i.test(job) && !/(draft|approval|review|confirm)/i.test(job)) {
      warnings.push(`routines.md '${heading}' sends or posts without a review step`);
    }
  }
}

function checkSkills(root: string, meta: Record<string, unknown> | null, errors: string[], warnings: string[]): void {
  const listed = meta?.skills;
  if (!Array.isArray(listed)) return;
  const skillsDir = path.join(root, "skills");
  if (listed.length > 0 && !fs.existsSync(skillsDir)) {
    errors.push("template.json lists skills but skills/ is missing");
    return;
  }
  const onDisk = fs.existsSync(skillsDir)
    ? new Set(fs.readdirSync(skillsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name))
    : new Set<string>();
  const ids: string[] = [];
  for (const skillId of listed) {
    if (typeof skillId !== "string" || !ID_RE.test(skillId)) {
      errors.push("template.json skills must be kebab-case ids");
      continue;
    }
    ids.push(skillId);
    const skillMd = path.join(skillsDir, skillId, "SKILL.md");
    const text = readText(skillMd);
    if (text === null) {
      errors.push(`skill '${skillId}' has no SKILL.md`);
      continue;
    }
    const { data, body } = splitFrontmatter(text);
    if (data === null || !data.name || !data.description) {
      errors.push(`skills/${skillId}/SKILL.md needs frontmatter with one-line name and description`);
      continue;
    }
    if (data.name !== skillId) errors.push(`skills/${skillId}/SKILL.md name '${data.name}' must equal the folder name`);
    if (data.description.length > 1024) errors.push(`skills/${skillId}/SKILL.md description is over 1024 characters`);
    if (!data.description.toLowerCase().includes("when")) {
      warnings.push(`skills/${skillId}: description should say when to use the skill`);
    }
    for (const match of body.matchAll(/\]\(([^)#]+)\)/g)) {
      const target = match[1] ?? "";
      if (/^[a-z]+:/i.test(target)) continue;
      const parts = target.split("/");
      if (parts.includes("..")) errors.push(`skills/${skillId}/SKILL.md links outside its folder: ${target}`);
      else if (!fs.existsSync(path.join(skillsDir, skillId, target))) {
        errors.push(`skills/${skillId}/SKILL.md links a missing file: ${target}`);
      }
    }
  }
  for (const extra of [...onDisk].filter((name) => !ids.includes(name)).sort()) {
    errors.push(`skills/${extra} is not listed in template.json`);
  }
  if (!ids.includes("getting-started")) {
    warnings.push("no 'getting-started' skill. An imported bot has no first conversation.");
  }
}

function checkChangelog(root: string, meta: Record<string, unknown> | null, errors: string[]): void {
  const text = readText(path.join(root, "CHANGELOG.md"));
  const version = meta?.version;
  if (text !== null && typeof version === "string" && !text.includes(`## ${version}`)) {
    errors.push(`CHANGELOG.md has no '## ${version}' entry`);
  }
}

function checkReadme(root: string, errors: string[]): void {
  const text = readText(path.join(root, "README.md"));
  if (text === null) return;
  if (!text.includes("recipe.json")) {
    errors.push("README.md must include a fallback prompt that points at recipe.json");
  }
}

interface LooseRecipe {
  profile?: { name?: unknown; description?: unknown; avatarColor?: unknown; avatarShape?: unknown };
  memory?: Array<{ kind?: unknown; content?: unknown }>;
  skills?: Array<{ name?: unknown; description?: unknown; content?: unknown; files?: unknown }>;
  routines?: Array<{ name?: unknown; slug?: unknown; description?: unknown; content?: unknown }>;
  plugins?: unknown;
  gettingStarted?: { skill?: unknown };
}

export function recipeShapeErrors(recipe: unknown, schema: SchemaEnum = loadSchema()): string[] {
  if (!isRecord(recipe)) return ["recipe must be an object"];
  const errors: string[] = [];
  for (const key of Object.keys(recipe)) {
    if (!["profile", "memory", "skills", "routines", "plugins", "gettingStarted"].includes(key)) {
      errors.push(`recipe has unknown field: ${key}`);
    }
  }
  for (const key of ["profile", "memory", "skills", "routines", "plugins"]) {
    if (!(key in recipe)) errors.push(`recipe is missing ${key}`);
  }
  const body = recipe as LooseRecipe;
  if (!isRecord(body.profile) || typeof body.profile.name !== "string" || !body.profile.name.trim()) {
    errors.push("recipe profile.name must be a non-empty string");
  }
  if (!isRecord(body.profile) || typeof body.profile.description !== "string" || !body.profile.description.trim()) {
    errors.push("recipe profile.description must be a non-empty string");
  }
  const colors = new Set(schema.properties?.profile?.properties?.avatarColor?.enum ?? []);
  const shapes = new Set(schema.properties?.profile?.properties?.avatarShape?.enum ?? []);
  const kinds = new Set(schema.properties?.memory?.items?.properties?.kind?.enum ?? []);
  if (isRecord(body.profile) && body.profile.avatarColor !== undefined && !colors.has(String(body.profile.avatarColor))) {
    errors.push(`recipe avatarColor is not allowed: ${String(body.profile.avatarColor)}`);
  }
  if (isRecord(body.profile) && body.profile.avatarShape !== undefined && !shapes.has(String(body.profile.avatarShape))) {
    errors.push(`recipe avatarShape is not allowed: ${String(body.profile.avatarShape)}`);
  }
  if (!Array.isArray(body.memory)) errors.push("recipe memory must be a list");
  else {
    for (const item of body.memory) {
      if (!isRecord(item) || typeof item.content !== "string" || !item.content.trim()) {
        errors.push("recipe memory content must be a non-empty string");
      }
      if (isRecord(item) && item.kind !== undefined && !kinds.has(String(item.kind))) {
        errors.push(`recipe memory kind is not allowed: ${String(item.kind)}`);
      }
    }
  }
  const names = new Set<string>();
  if (!Array.isArray(body.skills)) errors.push("recipe skills must be a list");
  else {
    for (const skill of body.skills) {
      if (!isRecord(skill)) {
        errors.push("recipe skill must be an object");
        continue;
      }
      for (const key of Object.keys(skill)) {
        if (!["name", "description", "content", "files"].includes(key)) {
          errors.push(`recipe skill has unknown field: ${key}`);
        }
      }
      for (const key of ["name", "description", "content"] as const) {
        if (typeof skill[key] !== "string" || !String(skill[key]).trim()) errors.push(`recipe skill ${key} must be a non-empty string`);
      }
      if (typeof skill.name === "string") {
        if (names.has(skill.name)) errors.push(`recipe duplicate skill name: ${skill.name}`);
        names.add(skill.name);
      }
      if (!("files" in skill)) continue;
      if (!Array.isArray(skill.files)) {
        errors.push("recipe skill files must be a list");
        continue;
      }
      const paths = new Set<string>();
      for (const file of skill.files) {
        if (!isRecord(file)) {
          errors.push("recipe skill file must be an object");
          continue;
        }
        for (const key of Object.keys(file)) {
          if (key !== "path" && key !== "content") errors.push(`recipe skill file has unknown field: ${key}`);
        }
        const filePath = file.path;
        const fileContent = file.content;
        const pathOk =
          typeof filePath === "string" &&
          filePath.trim().length > 0 &&
          !filePath.startsWith("/") &&
          !filePath.includes("\\") &&
          !filePath.split("/").includes("..");
        if (!pathOk) errors.push("recipe skill file path must stay inside the skill folder");
        else if (paths.has(filePath)) errors.push(`recipe skill duplicate file path: ${filePath}`);
        else paths.add(filePath);
        if (typeof fileContent !== "string" || !fileContent.trim()) {
          errors.push("recipe skill file content must be a non-empty string");
        } else if (typeof skill.content === "string" && !skill.content.includes(fileContent)) {
          errors.push(`recipe skill content is missing the text of ${String(filePath)}`);
        }
      }
    }
  }
  const slugs = new Set<string>();
  if (!Array.isArray(body.routines)) errors.push("recipe routines must be a list");
  else {
    for (const routine of body.routines) {
      if (!isRecord(routine)) {
        errors.push("recipe routine must be an object");
        continue;
      }
      for (const key of ["name", "slug", "description", "content"] as const) {
        if (typeof routine[key] !== "string" || !String(routine[key]).trim()) {
          errors.push(`recipe routine ${key} must be a non-empty string`);
        }
      }
      if (typeof routine.slug === "string") {
        if (slugs.has(routine.slug)) errors.push(`recipe duplicate routine slug: ${routine.slug}`);
        slugs.add(routine.slug);
      }
    }
  }
  if (!Array.isArray(body.plugins)) errors.push("recipe plugins must be a list");
  if (body.gettingStarted !== undefined) {
    const skill = isRecord(body.gettingStarted) ? body.gettingStarted.skill : undefined;
    if (typeof skill !== "string" || !names.has(skill)) {
      errors.push("recipe gettingStarted.skill must name one skill in the recipe");
    }
  }
  return errors;
}

function checkRecipe(root: string, errors: string[]): void {
  let rendered: string;
  try {
    rendered = renderRecipe(root);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
    return;
  }
  const target = path.join(root, "recipe.json");
  const current = readText(target);
  if (current === null) {
    errors.push("recipe.json is missing. Run build-recipe --write so the folder can be imported without a share link.");
    return;
  }
  if (current !== rendered) {
    errors.push("recipe.json is out of date. Run build-recipe --write.");
  }
  const parsed = JSON.parse(rendered) as Recipe;
  for (const problem of recipeShapeErrors(parsed)) errors.push(problem);
  const rules = numberedItems(sections(readText(path.join(root, "scope.md")) ?? "").get("Hard rules") ?? "");
  const memory = parsed.memory.map((item) => item.content);
  for (const rule of rules) {
    if (!memory.includes(rule)) errors.push("recipe memory is missing a hard rule from scope.md");
  }
}

function checkSweep(root: string, deny: string[], errors: string[]): void {
  const { hits } = sweep({ dir: root, deny });
  for (const hit of hits) errors.push(`${hit.file}:${hit.line}: ${hit.name}${hit.match ? `: ${hit.match}` : ""}`);
}

export function validateTemplateDir(root: string, options?: { deny?: string[] }): TemplateReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const resolved = path.resolve(root);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return { errors: [`${resolved} is not a folder`], warnings };
  }
  const schema = loadSchema();
  checkFiles(resolved, errors);
  const meta = checkMeta(resolved, schema, errors, warnings);
  checkNeutral(resolved, errors);
  checkScope(resolved, errors, warnings);
  checkChecks(resolved, errors);
  checkRoutines(resolved, errors, warnings);
  checkSkills(resolved, meta, errors, warnings);
  checkChangelog(resolved, meta, errors);
  checkReadme(resolved, errors);
  checkRecipe(resolved, errors);
  checkSweep(resolved, options?.deny ?? [], errors);
  return { errors, warnings };
}

function main(argv: string[]): number {
  const target = positionalArg(argv);
  if (!target) {
    console.log("usage: validate-template.ts <template-dir> [--deny word1,word2]");
    return 2;
  }
  const report = validateTemplateDir(target, { deny: readDeny(argv) });
  for (const item of report.warnings) console.log(`warn:  ${item}`);
  for (const item of report.errors) console.error(`error: ${item}`);
  console.log(`${report.errors.length} error(s), ${report.warnings.length} warning(s)`);
  return report.errors.length > 0 ? 1 : 0;
}

if (isDirectRun(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}

/**
 * Catalog, template, and skill checks.
 *
 * Root skills/<id>/ is the canonical skill. Each template vendors a copy at
 * templates/<domain>/<template-id>/skills/<id>/. Install from the template copy.
 * Edit the canonical skill, then sync.
 *
 * template.json may also list local skills that exist only inside that template
 * (for example getting-started). Those are not copied from skills/ and are not
 * deleted by sync. Catalog skills on the template must still match catalog.json.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const ID_RE_SOURCE = "^[a-z0-9]+(?:-[a-z0-9]+)*$";
const MAX_ID_LEN = 64;
const MAX_NAME_LEN = 80;
const MAX_CATALOG_DESCRIPTION = 200;
const MAX_SKILL_DESCRIPTION = 1024;

const CATALOG_KEYS = new Set(["$schema", "version", "skills", "templates"]);
export const SKILL_FIELDS = ["id", "name", "description", "domains", "path", "example"] as const;
export const TEMPLATE_FIELDS = [
  "id",
  "name",
  "description",
  "domain",
  "domains",
  "path",
  "skills",
  "example",
] as const;
const TEMPLATE_JSON_MATCH = ["id", "name", "description", "domain", "domains", "skills", "example"] as const;
const TEMPLATE_JSON_EXTRA = ["version", "status", "license", "credits", "avatar"] as const;
const TEMPLATE_FILES = [
  "README.md",
  "persona.md",
  "scope.md",
  "tools.md",
  "routines.md",
  "prompts.md",
  "checks.md",
  "grok-bot.md",
  "other-platforms.md",
  "template.json",
  "CHANGELOG.md",
  "skills/README.md",
] as const;
const CORE_FILES = ["persona.md", "scope.md", "tools.md", "routines.md", "prompts.md"] as const;
const README_MUST_MENTION = [...CORE_FILES, "grok-bot.md", "other-platforms.md", "skills/", "recipe.json"] as const;

const ID_RE = new RegExp(ID_RE_SOURCE);
export const HOST_PRODUCT_PATTERN =
  /\b(Grok(?:\s+Bot)?|Claude(?:\s+Code)?|ChatGPT|OpenAI|Cursor|GPTs?)\b/i;
const EXAMPLE_TOKEN = /\bEXAMPLE\b/;
const MARKDOWN_LINK = /\[[^\]]*\]\(([^)\s]+)/g;
const BACKTICK_PATH = /`([^`\n]+)`/g;

export const SKELETON_TEMPLATE = "skeletons/template";
export const SKILL_SCAFFOLD = "skills/agent-template-standard/assets/template";
export const PLUGIN_SKILL_SOURCE = "skills/agent-template-standard";
export const PLUGIN_SKILL_DEST = "plugins/agent-template-kit/skills/agent-template-standard";

export interface SkillEntry {
  id: string;
  name: string;
  description: string;
  domains: string[];
  path: string;
  example: boolean;
}

export interface TemplateEntry {
  id: string;
  name: string;
  description: string;
  domain: string;
  domains: string[];
  path: string;
  skills: string[];
  example: boolean;
}

export interface Catalog {
  version: number;
  skills: SkillEntry[];
  templates: TemplateEntry[];
}

export function isDirectRun(metaUrl: string): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(metaUrl));
  } catch {
    return path.resolve(entry) === fileURLToPath(metaUrl);
  }
}

function skillRelpath(skillId: string): string {
  return `skills/${skillId}`;
}

function templateRelpath(domain: string, templateId: string): string {
  return `templates/${domain}/${templateId}`;
}

export function displayPath(root: string, filePath: string): string {
  const relative = path.relative(path.resolve(root), path.resolve(filePath));
  if (relative.startsWith("..") || path.isAbsolute(relative)) return filePath.split(path.sep).join("/");
  return relative.split(path.sep).join("/");
}

export function safeJoin(root: string, relative: string): string {
  const rootReal = fs.realpathSync(root);
  const normalized = relative.replaceAll("\\", "/");
  if (path.posix.isAbsolute(normalized) || path.win32.isAbsolute(relative) || normalized.split("/").includes("..")) {
    throw new Error(`refusing to touch path outside the repository: ${relative}`);
  }
  const parts = normalized.split("/").filter((part) => part && part !== ".");
  const candidate = path.join(rootReal, ...parts);
  const back = path.relative(rootReal, candidate);
  if (back.startsWith("..") || path.isAbsolute(back)) {
    throw new Error(`refusing to touch path outside the repository: ${relative}`);
  }
  return candidate;
}

export function symlinkBlocking(root: string, target: string): string | null {
  const rootReal = fs.realpathSync(root);
  let current = target;
  while (current !== rootReal && current !== path.dirname(current)) {
    try {
      if (fs.lstatSync(current).isSymbolicLink()) return current;
    } catch {
      // Missing paths are not links. Keep walking toward the root.
    }
    current = path.dirname(current);
  }
  return null;
}

function readText(filePath: string): string | null {
  try {
    const bytes = fs.readFileSync(filePath);
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/\r\n/g, "\n");
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function jsonEqual(left: unknown, right: unknown): boolean {
  const stable = (value: unknown): string => {
    if (Array.isArray(value)) return `[${value.map((item) => stable(item)).join(",")}]`;
    if (isRecord(value)) {
      const entries = Object.entries(value).sort(([a], [b]) => a.localeCompare(b));
      return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
    }
    return JSON.stringify(value) ?? "null";
  };
  return stable(left) === stable(right);
}

export function readCatalog(root: string): { catalog: Catalog | null; problems: string[] } {
  const filePath = path.join(root, "catalog.json");
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return { catalog: null, problems: ["catalog.json is missing"] };
  }
  const text = readText(filePath);
  if (text === null) return { catalog: null, problems: ["catalog.json is not UTF-8 text"] };
  try {
    const data: unknown = JSON.parse(text);
    if (!isRecord(data)) return { catalog: null, problems: ["catalog.json must be a JSON object"] };
    return { catalog: data as unknown as Catalog, problems: [] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { catalog: null, problems: [`catalog.json is not valid JSON (${message})`] };
  }
}

function checkId(value: unknown, label: string): string[] {
  if (typeof value !== "string" || !ID_RE.test(value) || value.length > MAX_ID_LEN) {
    return [`${label} must be a kebab-case id of at most ${MAX_ID_LEN} characters`];
  }
  return [];
}

function checkSingleLine(value: unknown, label: string, limit: number): string[] {
  if (
    typeof value !== "string" ||
    !value ||
    value !== value.trim() ||
    value.includes("\n") ||
    value.includes("\r") ||
    value.length > limit
  ) {
    return [`${label} must be a single line of 1 to ${limit} characters`];
  }
  return [];
}

function checkDomains(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.length === 0) return [`${label} must be a non-empty list of domain ids`];
  const problems: string[] = [];
  for (let index = 0; index < value.length; index += 1) problems.push(...checkId(value[index], `${label}[${index}]`));
  const strings = value.filter((item): item is string => typeof item === "string");
  if (strings.length !== new Set(strings).size) problems.push(`${label} contains a duplicate domain`);
  return problems;
}

function checkExactKeys(entry: unknown, fields: readonly string[], label: string): string[] {
  if (!isRecord(entry)) return [`${label} must be an object`];
  const missing = fields.filter((key) => !(key in entry));
  const extra = Object.keys(entry).filter((key) => !fields.includes(key)).sort();
  const problems: string[] = [];
  if (missing.length > 0) problems.push(`${label} is missing ${missing.join(", ")}`);
  if (extra.length > 0) problems.push(`${label} has unknown fields ${extra.join(", ")}`);
  return problems;
}

export function checkCatalogShape(catalog: Record<string, unknown>): string[] {
  const problems: string[] = [];
  const extra = Object.keys(catalog).filter((key) => !CATALOG_KEYS.has(key)).sort();
  if (extra.length > 0) problems.push(`catalog.json has unknown fields ${extra.join(", ")}`);
  if (catalog.version !== 1) problems.push("catalog.json version must be 1");

  const skills = Array.isArray(catalog.skills) ? catalog.skills : [];
  const templates = Array.isArray(catalog.templates) ? catalog.templates : [];
  if (!Array.isArray(catalog.skills)) problems.push("catalog.json skills must be a list");
  if (!Array.isArray(catalog.templates)) problems.push("catalog.json templates must be a list");

  const skillIds: string[] = [];
  for (let index = 0; index < skills.length; index += 1) {
    const entry = skills[index];
    const label = `skills[${index}]`;
    problems.push(...checkExactKeys(entry, SKILL_FIELDS, label));
    if (!isRecord(entry)) continue;
    problems.push(...checkId(entry.id, `${label}.id`));
    problems.push(...checkSingleLine(entry.name, `${label}.name`, MAX_NAME_LEN));
    problems.push(...checkSingleLine(entry.description, `${label}.description`, MAX_CATALOG_DESCRIPTION));
    problems.push(...checkDomains(entry.domains, `${label}.domains`));
    if (typeof entry.example !== "boolean") problems.push(`${label}.example must be a boolean`);
    const skillId = entry.id;
    const domains = entry.domains;
    if (typeof skillId === "string" && ID_RE.test(skillId)) {
      const expected = skillRelpath(skillId);
      if (entry.path !== expected) problems.push(`${label}.path must be ${expected}`);
      if (skillIds.includes(skillId)) problems.push(`duplicate skill id ${skillId}`);
      skillIds.push(skillId);
    }
    if (typeof entry.example === "boolean" && Array.isArray(domains)) {
      const tagged = domains.includes("example");
      if (entry.example && !tagged) problems.push(`${label} is an example, so domains must include example`);
      if (tagged && entry.example === false) problems.push(`${label} uses the example domain, so example must be true`);
    }
  }

  const knownSkills = new Set(skillIds);
  const templateIds: string[] = [];
  for (let index = 0; index < templates.length; index += 1) {
    const entry = templates[index];
    const label = `templates[${index}]`;
    problems.push(...checkExactKeys(entry, TEMPLATE_FIELDS, label));
    if (!isRecord(entry)) continue;
    problems.push(...checkId(entry.id, `${label}.id`));
    problems.push(...checkId(entry.domain, `${label}.domain`));
    problems.push(...checkSingleLine(entry.name, `${label}.name`, MAX_NAME_LEN));
    problems.push(...checkSingleLine(entry.description, `${label}.description`, MAX_CATALOG_DESCRIPTION));
    problems.push(...checkDomains(entry.domains, `${label}.domains`));
    if (typeof entry.example !== "boolean") problems.push(`${label}.example must be a boolean`);
    const domains = entry.domains;
    const domain = entry.domain;
    if (Array.isArray(domains) && domains.length > 0 && domain !== domains[0]) {
      problems.push(`${label}.domain must match domains[0] and the folder name`);
    }
    const templateId = entry.id;
    if (typeof templateId === "string" && typeof domain === "string" && ID_RE.test(templateId) && ID_RE.test(domain)) {
      const expected = templateRelpath(domain, templateId);
      if (entry.path !== expected) problems.push(`${label}.path must be ${expected}`);
      if (templateIds.includes(templateId)) problems.push(`duplicate template id ${templateId}`);
      templateIds.push(templateId);
    }
    if (typeof entry.example === "boolean") {
      if (entry.example && domain !== "example") problems.push(`${label} is an example, so domain must be example`);
      if (domain === "example" && entry.example === false) {
        problems.push(`${label} uses the example domain, so example must be true`);
      }
    }
    const skillList = entry.skills;
    if (!Array.isArray(skillList)) problems.push(`${label}.skills must be a list`);
    else {
      const seenLocal: string[] = [];
      for (let skillIndex = 0; skillIndex < skillList.length; skillIndex += 1) {
        const skillId = skillList[skillIndex];
        problems.push(...checkId(skillId, `${label}.skills[${skillIndex}]`));
        if (typeof skillId === "string" && seenLocal.includes(skillId)) {
          problems.push(`${label} lists skill ${skillId} more than once`);
        }
        if (typeof skillId === "string") {
          seenLocal.push(skillId);
          if (!knownSkills.has(skillId)) problems.push(`${label} lists unknown skill ${skillId}`);
        }
      }
    }
  }
  return problems;
}

function checkSchemaFile(root: string): string[] {
  const filePath = path.join(root, "catalog.schema.json");
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return ["catalog.schema.json is missing"];
  const text = readText(filePath);
  if (text === null) return ["catalog.schema.json is not UTF-8 text"];
  let schema: unknown;
  try {
    schema = JSON.parse(text);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return [`catalog.schema.json is not valid JSON (${message})`];
  }
  const defs = isRecord(schema) && isRecord(schema.$defs) ? schema.$defs : null;
  const skillRequired = defs && isRecord(defs.skill) ? defs.skill.required : null;
  const templateRequired = defs && isRecord(defs.template) ? defs.template.required : null;
  if (!Array.isArray(skillRequired) || !Array.isArray(templateRequired)) {
    return ["catalog.schema.json is missing $defs.skill.required or $defs.template.required"];
  }
  const problems: string[] = [];
  if (!jsonEqual([...skillRequired].sort(), [...SKILL_FIELDS].sort())) {
    problems.push("catalog.schema.json skill.required does not match the validator");
  }
  if (!jsonEqual([...templateRequired].sort(), [...TEMPLATE_FIELDS].sort())) {
    problems.push("catalog.schema.json template.required does not match the validator");
  }
  return problems;
}

function checkTree(root: string, catalog: Catalog): string[] {
  const problems: string[] = [];
  const skillsDir = path.join(root, "skills");
  const templatesDir = path.join(root, "templates");
  if (!fs.existsSync(skillsDir) || !fs.statSync(skillsDir).isDirectory()) problems.push("skills/ is missing");
  if (!fs.existsSync(templatesDir) || !fs.statSync(templatesDir).isDirectory()) problems.push("templates/ is missing");
  if (problems.length > 0) return problems;

  const foundSkills = new Set<string>();
  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(skillsDir, entry.name);
    if (entry.isSymbolicLink()) {
      problems.push(`skills/${entry.name} is a symlink`);
      continue;
    }
    if (entry.isFile()) {
      if (entry.name !== "README.md") problems.push(`skills/${entry.name} is not a skill directory`);
      continue;
    }
    if (entry.isDirectory()) {
      foundSkills.add(entry.name);
      if (!fs.existsSync(path.join(full, "SKILL.md")) || !fs.statSync(path.join(full, "SKILL.md")).isFile()) {
        problems.push(`skills/${entry.name}/SKILL.md is missing`);
      }
      continue;
    }
    problems.push(`skills/${entry.name} is not a skill directory`);
  }

  const catalogSkills = new Set(catalog.skills.map((entry) => entry.id));
  for (const skillId of [...foundSkills].filter((id) => !catalogSkills.has(id)).sort()) {
    problems.push(`skills/${skillId} is missing from catalog.json`);
  }
  for (const skillId of [...catalogSkills].filter((id) => !foundSkills.has(id)).sort()) {
    problems.push(`catalog.json lists ${skillId}, and skills/${skillId} is missing`);
  }

  const foundTemplates = new Set<string>();
  for (const domainDir of fs.readdirSync(templatesDir, { withFileTypes: true })) {
    if (domainDir.name.startsWith(".")) continue;
    const relativeDomain = `templates/${domainDir.name}`;
    const domainPath = path.join(templatesDir, domainDir.name);
    if (domainDir.isSymbolicLink()) {
      problems.push(`${relativeDomain} is a symlink`);
      continue;
    }
    if (!domainDir.isDirectory()) {
      problems.push(`${relativeDomain} is not a domain directory`);
      continue;
    }
    const children = fs.readdirSync(domainPath, { withFileTypes: true });
    if (children.length === 0) problems.push(`${relativeDomain} is empty`);
    for (const child of children) {
      const relativeTemplate = `${relativeDomain}/${child.name}`;
      if (child.isSymbolicLink()) problems.push(`${relativeTemplate} is a symlink`);
      else if (child.isDirectory()) foundTemplates.add(relativeTemplate);
      else problems.push(`${relativeTemplate} is not a template directory`);
    }
  }

  const catalogTemplates = new Set(catalog.templates.map((entry) => entry.path));
  for (const found of [...foundTemplates].filter((item) => !catalogTemplates.has(item)).sort()) {
    problems.push(`${found} is missing from catalog.json`);
  }
  for (const listed of [...catalogTemplates].filter((item) => !foundTemplates.has(item)).sort()) {
    problems.push(`catalog.json lists ${listed}, and that directory is missing`);
  }
  return problems;
}

function splitFrontmatter(text: string): { raw: string; body: string } | null {
  if (!text.startsWith("---")) return null;
  const lines = text.split("\n");
  if ((lines[0] ?? "").trim() !== "---") return null;
  for (let index = 1; index < lines.length; index += 1) {
    if ((lines[index] ?? "").trim() === "---") {
      return { raw: lines.slice(1, index).join("\n"), body: lines.slice(index + 1).join("\n") };
    }
  }
  return null;
}

function parseFrontmatter(text: string, label: string): { data: Record<string, string> | null; body: string; problems: string[] } {
  const parts = splitFrontmatter(text);
  if (parts === null) {
    return { data: null, body: "", problems: [`${label} must start with YAML frontmatter opened and closed by ---`] };
  }
  const data: Record<string, string> = {};
  const problems: string[] = [];
  const rawLines = parts.raw.length > 0 ? parts.raw.split("\n") : [];
  for (let index = 0; index < rawLines.length; index += 1) {
    const line = rawLines[index] ?? "";
    if (!line.trim()) continue;
    if (/^\s/.test(line)) {
      problems.push(`${label} frontmatter values must be single-line (line ${index + 2})`);
      continue;
    }
    if (!line.includes(":")) {
      problems.push(`${label} has an invalid frontmatter line ${index + 2}`);
      continue;
    }
    const splitAt = line.indexOf(":");
    const key = line.slice(0, splitAt).trim();
    let value = line.slice(splitAt + 1).trim();
    if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value[0] === value[value.length - 1]) {
      value = value.slice(1, -1);
    }
    if (key in data) {
      problems.push(`${label} repeats frontmatter key ${key}`);
      continue;
    }
    data[key] = value;
  }
  if (problems.length > 0) return { data: null, body: parts.body, problems };
  return { data, body: parts.body, problems };
}

function extractRefs(text: string): Set<string> {
  const found = new Set<string>();
  MARKDOWN_LINK.lastIndex = 0;
  BACKTICK_PATH.lastIndex = 0;
  for (const match of text.matchAll(MARKDOWN_LINK)) {
    let target = (match[1] ?? "").split("#", 1)[0]?.trim() ?? "";
    if (target.startsWith("<") && target.endsWith(">")) target = target.slice(1, -1);
    if (target && !target.startsWith("http://") && !target.startsWith("https://") && !target.startsWith("mailto:")) {
      found.add(target.replace(/^\.\//, ""));
    }
  }
  for (const match of text.matchAll(BACKTICK_PATH)) {
    const target = (match[1] ?? "").trim();
    if (target.startsWith("http://") || target.startsWith("https://") || target.startsWith("mailto:")) continue;
    if (target.includes("/") || /\.[A-Za-z0-9]+$/.test(target)) {
      found.add((target.split("#", 1)[0] ?? "").replace(/^\.\//, ""));
    }
  }
  return found;
}

function checkSkillLinks(root: string, skillDir: string, skillMd: string, referenced: Set<string>): string[] {
  const problems: string[] = [];
  const label = displayPath(root, skillMd);
  for (const ref of [...referenced].sort()) {
    if (!ref || ref.startsWith("#") || ref.startsWith("http://") || ref.startsWith("https://") || ref.startsWith("mailto:")) {
      continue;
    }
    const outside = ref.startsWith("/") || ref.startsWith("\\") || ref.includes("\\") || ref.split("/").includes("..");
    if (outside) {
      problems.push(`${label} links outside the skill folder: ${ref}`);
      continue;
    }
    const target = path.join(skillDir, ...ref.split("/"));
    const relative = path.relative(skillDir, target);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      problems.push(`${label} links outside the skill folder: ${ref}`);
      continue;
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      problems.push(`${label} links to ${ref}, and that file is missing`);
    }
  }
  return problems;
}

function listFiles(dir: string): string[] {
  const files: string[] = [];
  const visit = (current: string): void => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isSymbolicLink() || entry.isFile()) files.push(full);
      else if (entry.isDirectory()) visit(full);
    }
  };
  if (fs.existsSync(dir)) visit(dir);
  return files;
}

function checkSkillPackage(root: string, skillDir: string): string[] {
  const problems: string[] = [];
  const skillMd = path.join(skillDir, "SKILL.md");
  const files = listFiles(skillDir);
  for (const filePath of files) {
    if (fs.lstatSync(filePath).isSymbolicLink()) problems.push(`${displayPath(root, filePath)} is a symlink`);
  }
  const text = fs.existsSync(skillMd) ? readText(skillMd) : null;
  const referenced = text !== null ? extractRefs(text) : new Set<string>();
  if (text !== null) problems.push(...checkSkillLinks(root, skillDir, skillMd, referenced));
  for (const filePath of files) {
    if (fs.lstatSync(filePath).isSymbolicLink()) continue;
    const relative = path.relative(skillDir, filePath).split(path.sep).join("/");
    const fileText = readText(filePath);
    if (fileText === null) {
      problems.push(`${displayPath(root, filePath)} must be UTF-8 text`);
      continue;
    }
    if (fileText.includes("../") || fileText.includes("..\\")) {
      problems.push(
        `${displayPath(root, filePath)} references a parent directory. Keep skill files inside the skill folder.`,
      );
    }
    if (filePath === skillMd) continue;
    if (!referenced.has(relative)) {
      problems.push(
        `${displayPath(root, filePath)} is not linked from SKILL.md. Add a relative link so an agent can find the file.`,
      );
    }
  }
  return problems;
}

function checkSkills(root: string, catalog: Catalog): string[] {
  const problems: string[] = [];
  for (const entry of catalog.skills) {
    const skillDir = path.join(root, entry.path);
    const skillMd = path.join(skillDir, "SKILL.md");
    if (!fs.existsSync(skillMd) || !fs.statSync(skillMd).isFile()) continue;
    const text = readText(skillMd);
    if (text === null) {
      problems.push(`${entry.path}/SKILL.md must be UTF-8 text`);
      continue;
    }
    const parsed = parseFrontmatter(text, `${entry.path}/SKILL.md`);
    problems.push(...parsed.problems);
    if (parsed.data !== null) {
      if (!("name" in parsed.data) || !("description" in parsed.data)) {
        problems.push(`${entry.path}/SKILL.md frontmatter needs name and description`);
      }
      if (parsed.data.name !== entry.id) problems.push(`${entry.path}/SKILL.md name must be ${entry.id}`);
      const description = parsed.data.description ?? "";
      if (!description || description !== description.trim() || description.length > MAX_SKILL_DESCRIPTION) {
        problems.push(
          `${entry.path}/SKILL.md description must be one line of 1 to ${MAX_SKILL_DESCRIPTION} characters`,
        );
      }
      if (!parsed.body.trim()) problems.push(`${entry.path}/SKILL.md is missing instructions`);
      if (entry.example && !EXAMPLE_TOKEN.test(parsed.body)) {
        problems.push(`${entry.path}/SKILL.md must contain the token EXAMPLE`);
      }
      if (!entry.example && EXAMPLE_TOKEN.test(parsed.body)) {
        problems.push(`${entry.path}/SKILL.md contains EXAMPLE. Set example to true, or remove that token.`);
      }
    }
    problems.push(...checkSkillPackage(root, skillDir));
  }
  return problems;
}

function platformLines(text: string): number[] {
  return text
    .split("\n")
    .map((line, index) => (line.match(HOST_PRODUCT_PATTERN) ? index + 1 : 0))
    .filter((line) => line > 0);
}

function knownSkillIds(catalog: Catalog): Set<string> {
  return new Set(catalog.skills.map((entry) => entry.id));
}

function checkTemplates(root: string, catalog: Catalog): string[] {
  const problems: string[] = [];
  const known = knownSkillIds(catalog);
  for (const entry of catalog.templates) {
    const templateDir = path.join(root, entry.path);
    if (!fs.existsSync(templateDir) || !fs.statSync(templateDir).isDirectory()) continue;
    for (const relative of TEMPLATE_FILES) {
      const filePath = path.join(templateDir, relative);
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) problems.push(`${entry.path}/${relative} is missing`);
    }
    const metaPath = path.join(templateDir, "template.json");
    if (fs.existsSync(metaPath) && fs.statSync(metaPath).isFile()) {
      const raw = readText(metaPath);
      let meta: unknown = null;
      if (raw === null) problems.push(`${entry.path}/template.json must be UTF-8 text`);
      else {
        try {
          meta = JSON.parse(raw) as unknown;
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          problems.push(`${entry.path}/template.json is not valid JSON (${message})`);
        }
      }
      if (isRecord(meta)) {
        const allowed = new Set<string>([...TEMPLATE_JSON_MATCH, ...TEMPLATE_JSON_EXTRA]);
        const missing = TEMPLATE_JSON_MATCH.filter((key) => !(key in meta));
        const extra = Object.keys(meta).filter((key) => !allowed.has(key)).sort();
        if (missing.length > 0) problems.push(`${entry.path}/template.json is missing ${missing.join(", ")}`);
        if (extra.length > 0) problems.push(`${entry.path}/template.json has unknown fields ${extra.join(", ")}`);
        for (const key of TEMPLATE_JSON_MATCH) {
          if (key === "skills" || !(key in meta)) continue;
          if (!jsonEqual(meta[key], entry[key])) {
            problems.push(`${entry.path}/template.json ${key} does not match catalog.json`);
          }
        }
        if (Array.isArray(meta.skills)) {
          const canonical = meta.skills.filter((skillId): skillId is string => typeof skillId === "string" && known.has(skillId));
          if (!jsonEqual(canonical, entry.skills)) {
            problems.push(`${entry.path}/template.json canonical skills must match catalog.json skills in the same order`);
          }
          for (const skillId of meta.skills) {
            if (typeof skillId !== "string" || known.has(skillId)) continue;
            const skillMd = path.join(templateDir, "skills", skillId, "SKILL.md");
            if (!fs.existsSync(skillMd) || !fs.statSync(skillMd).isFile()) {
              problems.push(`${entry.path}/template.json lists local skill ${skillId}, and skills/${skillId}/SKILL.md is missing`);
            }
          }
        }
      } else if (meta !== null) problems.push(`${entry.path}/template.json must be an object`);
    }
    const readme = path.join(templateDir, "README.md");
    const readmeText = fs.existsSync(readme) ? readText(readme) : null;
    if (fs.existsSync(readme) && readmeText === null) problems.push(`${entry.path}/README.md must be UTF-8 text`);
    if (readmeText !== null) {
      if (entry.example && !EXAMPLE_TOKEN.test(readmeText)) problems.push(`${entry.path}/README.md must contain the token EXAMPLE`);
      if (!entry.example && EXAMPLE_TOKEN.test(readmeText)) {
        problems.push(`${entry.path}/README.md contains EXAMPLE. Set example to true, or remove that token.`);
      }
      for (const token of README_MUST_MENTION) {
        if (!readmeText.includes(token)) problems.push(`${entry.path}/README.md must mention ${token}`);
      }
    }
    for (const relative of CORE_FILES) {
      const filePath = path.join(templateDir, relative);
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) continue;
      const text = readText(filePath);
      if (text === null) {
        problems.push(`${entry.path}/${relative} must be UTF-8 text`);
        continue;
      }
      const lines = platformLines(text);
      if (lines.length > 0) {
        problems.push(
          `${entry.path}/${relative} names a host product on line ${lines.join(", ")}. Put host setup in grok-bot.md and other-platforms.md.`,
        );
      }
    }
  }
  return problems;
}

export function describeTreeDiff(left: string, right: string): string | null {
  if (!fs.existsSync(right)) return "the copy is missing";
  if (!fs.statSync(right).isDirectory() && !fs.lstatSync(right).isSymbolicLink()) return "the copy is not a directory";
  if (fs.lstatSync(right).isSymbolicLink()) return "the copy is a symlink";
  const leftNames = new Set(fs.readdirSync(left));
  const rightNames = new Set(fs.readdirSync(right));
  const parts: string[] = [];
  const missing = [...leftNames].filter((name) => !rightNames.has(name)).sort();
  const extra = [...rightNames].filter((name) => !leftNames.has(name)).sort();
  if (missing.length > 0) parts.push(`missing in copy: ${missing.join(", ")}`);
  if (extra.length > 0) parts.push(`extra in copy: ${extra.join(", ")}`);
  for (const name of [...leftNames].filter((item) => rightNames.has(item)).sort()) {
    const leftPath = path.join(left, name);
    const rightPath = path.join(right, name);
    if (fs.lstatSync(leftPath).isSymbolicLink() || fs.lstatSync(rightPath).isSymbolicLink()) parts.push(`symlink: ${name}`);
    else if (fs.statSync(leftPath).isDirectory() && fs.statSync(rightPath).isDirectory()) {
      const nested = describeTreeDiff(leftPath, rightPath);
      if (nested) parts.push(`${name}/ (${nested})`);
    } else if (fs.statSync(leftPath).isFile() && fs.statSync(rightPath).isFile()) {
      const leftBytes = fs.readFileSync(leftPath);
      const rightBytes = fs.readFileSync(rightPath);
      if (!leftBytes.equals(rightBytes)) parts.push(`different file: ${name}`);
    } else parts.push(`type mismatch: ${name}`);
  }
  return parts.length === 0 ? null : parts.join("; ");
}

function removeTree(target: string): void {
  if (fs.lstatSync(target).isSymbolicLink()) throw new Error(`refusing to remove symlink ${target}`);
  fs.rmSync(target, { recursive: true, force: false });
}

function readTemplateSkillIds(templateDir: string): string[] | null {
  const filePath = path.join(templateDir, "template.json");
  const text = readText(filePath);
  if (text === null) return null;
  try {
    const meta: unknown = JSON.parse(text);
    if (!isRecord(meta) || !Array.isArray(meta.skills)) return null;
    return meta.skills.filter((skillId): skillId is string => typeof skillId === "string");
  } catch {
    return null;
  }
}

export function syncCopies(root: string, catalog: Catalog, write: boolean): { problems: string[]; actions: string[] } {
  const problems: string[] = [];
  const actions: string[] = [];
  const known = knownSkillIds(catalog);
  for (const template of catalog.templates) {
    const relTemplate = template.path;
    let skillsRoot: string;
    try {
      skillsRoot = safeJoin(root, path.posix.join(relTemplate, "skills"));
    } catch (err) {
      problems.push(err instanceof Error ? err.message : String(err));
      continue;
    }
    const blockedRoot = symlinkBlocking(root, skillsRoot);
    if (blockedRoot) {
      problems.push(
        `${relTemplate}/skills is a symlink or sits under one (${path.basename(blockedRoot)}). Refusing to follow it.`,
      );
      continue;
    }
    const expected = template.skills;
    if (fs.existsSync(skillsRoot) && !fs.statSync(skillsRoot).isDirectory()) {
      problems.push(`${relTemplate}/skills is not a directory`);
      continue;
    }
    const declared = readTemplateSkillIds(path.join(root, relTemplate));
    const local = (declared ?? []).filter((skillId) => !expected.includes(skillId) && !known.has(skillId));
    const keep = new Set([...expected, ...local]);
    const actual = fs.existsSync(skillsRoot)
      ? fs
          .readdirSync(skillsRoot, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
          .map((entry) => entry.name)
          .sort()
      : [];
    for (const name of actual) {
      if (keep.has(name)) continue;
      let destination: string;
      try {
        destination = safeJoin(root, path.posix.join(relTemplate, "skills", name));
      } catch (err) {
        problems.push(err instanceof Error ? err.message : String(err));
        continue;
      }
      const blocked = symlinkBlocking(root, destination);
      if (blocked) {
        problems.push(
          `${relTemplate}/skills/${name} is a symlink or sits under one (${path.basename(blocked)}). Refusing to delete it.`,
        );
        continue;
      }
      if (write) {
        try {
          removeTree(destination);
        } catch (err) {
          problems.push(err instanceof Error ? err.message : String(err));
          continue;
        }
        actions.push(`removed ${relTemplate}/skills/${name}`);
      } else {
        problems.push(`${relTemplate}/skills/${name} is not listed on the template. Run npm run sync-skills.`);
      }
    }
    for (const skillId of expected) {
      let source: string;
      let destination: string;
      try {
        source = safeJoin(root, path.posix.join("skills", skillId));
        destination = safeJoin(root, path.posix.join(relTemplate, "skills", skillId));
      } catch (err) {
        problems.push(err instanceof Error ? err.message : String(err));
        continue;
      }
      const sourceLink = symlinkBlocking(root, source);
      const destLink = symlinkBlocking(root, destination);
      if (sourceLink || destLink) {
        const blockedName = path.basename(sourceLink ?? destLink ?? destination);
        problems.push(
          `${relTemplate}/skills/${skillId} is a symlink or sits under one (${blockedName}). Refusing to replace it.`,
        );
        continue;
      }
      if (!fs.existsSync(source) || !fs.statSync(source).isDirectory()) {
        problems.push(`${relTemplate} lists ${skillId}, and skills/${skillId} is missing`);
        continue;
      }
      const diff = describeTreeDiff(source, destination);
      if (diff === null) continue;
      if (!write) {
        problems.push(
          `${relTemplate}/skills/${skillId} does not match skills/${skillId} (${diff}). Edit skills/${skillId} and run npm run sync-skills.`,
        );
        continue;
      }
      if (fs.existsSync(destination)) removeTree(destination);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.cpSync(source, destination, { recursive: true, dereference: false });
      actions.push(`copied skills/${skillId} -> ${relTemplate}/skills/${skillId}`);
    }
  }
  return { problems, actions };
}

export function validateRepository(root: string): string[] {
  const problems = checkSchemaFile(root);
  const loaded = readCatalog(root);
  problems.push(...loaded.problems);
  if (loaded.catalog === null) return problems;
  const shape = checkCatalogShape(loaded.catalog as unknown as Record<string, unknown>);
  problems.push(...shape);
  if (shape.length > 0) return problems;
  const catalog = loaded.catalog;
  problems.push(...checkTree(root, catalog));
  problems.push(...checkSkills(root, catalog));
  problems.push(...checkTemplates(root, catalog));
  const drift = syncCopies(root, catalog, false);
  problems.push(...drift.problems);
  return problems;
}

export function syncRepository(root: string, write: boolean): { problems: string[]; actions: string[] } {
  const loaded = readCatalog(root);
  if (loaded.catalog === null) return { problems: loaded.problems, actions: [] };
  const shape = checkCatalogShape(loaded.catalog as unknown as Record<string, unknown>);
  if (shape.length > 0) return { problems: [...loaded.problems, ...shape], actions: [] };
  const result = syncCopies(root, loaded.catalog, write);
  return { problems: [...loaded.problems, ...result.problems], actions: result.actions };
}

export function copyTree(source: string, destination: string): void {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  if (fs.existsSync(destination)) {
    if (fs.lstatSync(destination).isSymbolicLink()) throw new Error(`refusing to remove symlink ${destination}`);
    fs.rmSync(destination, { recursive: true });
  }
  fs.cpSync(source, destination, { recursive: true, dereference: false });
}

/**
 * Shared parsers for the template standard scripts.
 * The markdown in a template folder is the source of truth. recipe.json is generated from it.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SEMVER_RE = /^\d+\.\d+\.\d+$/;

/** Same host-product pattern as scripts/catalog.ts. Keep the two sources identical. */
export const HOST_NAMES =
  /\b(Grok(?:\s+Bot)?|Claude(?:\s+Code)?|ChatGPT|OpenAI|Cursor|GPTs?)\b/i;

export const NEUTRAL_FILES = [
  "persona.md",
  "scope.md",
  "tools.md",
  "routines.md",
  "prompts.md",
  "checks.md",
] as const;

export const REQUIRED_FILES = [
  "template.json",
  "README.md",
  "persona.md",
  "scope.md",
  "tools.md",
  "routines.md",
  "prompts.md",
  "checks.md",
  "grok-bot.md",
  "other-platforms.md",
  "CHANGELOG.md",
] as const;

export const STATUSES = ["draft", "stable", "deprecated"] as const;

export const CHECK_TYPES = ["covered", "gap", "trap", "injection", "approval", "stop"] as const;
export type CheckType = (typeof CHECK_TYPES)[number];

export const WORKED_EXAMPLE_REL =
  "skills/agent-template-standard/examples/request-triage-assistant";

export const SCHEMA_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "recipe.schema.json",
);

export function isDirectRun(metaUrl: string): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(metaUrl));
  } catch {
    return path.resolve(entry) === fileURLToPath(metaUrl);
  }
}

export function readText(filePath: string): string | null {
  try {
    const bytes = fs.readFileSync(filePath);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/\r\n/g, "\n");
    if (text.includes("\0")) return null;
    return text;
  } catch {
    return null;
  }
}

export function loadJson(filePath: string): { value: unknown; error: string | null } {
  const text = readText(filePath);
  if (text === null) return { value: null, error: `${path.basename(filePath)} is missing or unreadable` };
  try {
    return { value: JSON.parse(text) as unknown, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { value: null, error: `${path.basename(filePath)} is not valid JSON: ${message}` };
  }
}

/** One-line scalar frontmatter. Folded values continue on indented lines. */
export function splitFrontmatter(text: string): { data: Record<string, string> | null; body: string } {
  if (!text.startsWith("---\n")) return { data: null, body: text };
  const end = text.indexOf("\n---", 4);
  if (end === -1) return { data: null, body: text };
  const block = text.slice(4, end);
  const body = text.slice(end + 4).replace(/^\n/, "");
  const data: Record<string, string> = {};
  let key: string | null = null;
  for (const line of block.split("\n")) {
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (match) {
      key = match[1] ?? null;
      if (key === null) continue;
      const raw = (match[2] ?? "").trim();
      data[key] = raw === ">-" || raw === ">" || raw === "|" || raw === "|-" ? "" : raw.replace(/^["']|["']$/g, "");
    } else if (key && (line.startsWith(" ") || line.startsWith("\t"))) {
      data[key] = `${data[key] ?? ""} ${line.trim()}`.trim();
    }
  }
  return { data, body };
}

export function sections(text: string, level = 2): Map<string, string> {
  const pattern = new RegExp(`^${"#".repeat(level)}\\s+(.+?)\\s*$`, "gm");
  const found: RegExpExecArray[] = [];
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) found.push(match);
  const out = new Map<string, string>();
  for (let i = 0; i < found.length; i += 1) {
    const current = found[i];
    const next = found[i + 1];
    if (!current) continue;
    const heading = current[1] ?? "";
    const start = current.index + current[0].length;
    const end = next ? next.index : text.length;
    out.set(heading, text.slice(start, end).trim());
  }
  return out;
}

export function numberedItems(text: string): string[] {
  const items: string[] = [];
  for (const line of text.split("\n")) {
    const match = /^\s*\d+\.\s+(.*)$/.exec(line);
    if (match) {
      items.push((match[1] ?? "").trim());
    } else if (items.length > 0 && (line.startsWith("   ") || line.startsWith("\t")) && line.trim()) {
      items[items.length - 1] = `${items[items.length - 1]} ${line.trim()}`;
    }
  }
  return items;
}

export function oneLine(text: string): string {
  return text.split(/\s+/).filter(Boolean).join(" ");
}

export function readDeny(argv: string[]): string[] {
  const index = argv.indexOf("--deny");
  if (index === -1) return [];
  const value = argv[index + 1] ?? "";
  return value.split(",").map((word) => word.trim()).filter(Boolean);
}

export function positionalArg(argv: string[]): string | undefined {
  const flagsWithValue = new Set(["--deny"]);
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? "";
    if (flagsWithValue.has(token)) {
      i += 1;
      continue;
    }
    if (token.startsWith("--")) continue;
    return token;
  }
  return undefined;
}

export interface RecipeProfile {
  name: string;
  description: string;
  avatarColor?: string;
  avatarShape?: string;
}

export interface RecipeMemory {
  kind: "profile" | "log";
  content: string;
  createdAt?: string;
}

export interface RecipeSkillFile {
  path: string;
  content: string;
}

export interface RecipeSkill {
  name: string;
  description: string;
  content: string;
  files?: RecipeSkillFile[];
}

export interface RecipeRoutine {
  name: string;
  slug: string;
  description: string;
  content: string;
}

export interface RecipePlugin {
  name: string;
  pluginId: string;
  description?: string;
}

export interface Recipe {
  profile: RecipeProfile;
  memory: RecipeMemory[];
  skills: RecipeSkill[];
  routines: RecipeRoutine[];
  plugins: RecipePlugin[];
  gettingStarted?: { skill: string };
}

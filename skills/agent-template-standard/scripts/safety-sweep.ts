/**
 * Refuse secrets, private workspace links, and non-public npm registries.
 *
 * Repo mode (no path argument) lists tracked and untracked files through git,
 * skipping gitignored paths. Directory mode walks one folder, which is what a
 * template check uses. Patterns are written so this file does not match itself.
 *
 * The checks follow the pre-publish sweep in ethanolivertroy/grok-grc-agent-starter
 * (MIT). This file is a separate implementation.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDirectRun, positionalArg, readDeny, readText } from "./common.ts";

export const NPM_REGISTRY_HOST = "registry.npmjs.org";

export interface SweepPattern {
  name: string;
  regex: RegExp;
}

export const PATTERNS: SweepPattern[] = [
  { name: "Slack token", regex: /\bxox[abeoprs]-[A-Za-z0-9-]{10,}/ },
  { name: "Slack app token", regex: /\bxapp-[A-Za-z0-9-]{10,}/ },
  { name: "Slack webhook", regex: /hooks\.slack\.com\/services\//i },
  { name: "Slack workspace link", regex: /\b[\w-]+\.slack\.com\/(?:archives|files|team)\//i },
  { name: "Slack channel or user id", regex: /\b[CUW]0[A-Z0-9]{8,10}\b/ },
  { name: "Private key block", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "AWS access key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  {
    name: "API token",
    regex:
      /\b(?:crsr_|ghp_|gho_|ghu_|ghs_|github_pat_|glpat-|sk-(?:ant-|proj-)?|[sr]k_(?:live|test)_|lin_api_|ntn_|AIza)[A-Za-z0-9_-]{16,}/,
  },
  { name: "xAI API key", regex: /\bxai-[A-Za-z0-9]{32,}/ },
  { name: "Grok API key", regex: /\bgrok_[0-9A-Fa-f]{32}_[0-9A-Fa-f]{64}\b/ },
  { name: "JSON Web Token", regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  {
    name: "Generic API key assignment",
    regex: /(?:api[_-]?key|secret|token|password)\s*[:=]\s*["'][A-Za-z0-9_-]{16,}["']/i,
  },
  { name: "Credential in URL", regex: /\b[a-z][a-z0-9+.-]*:\/\/[^\s/?#@:]*:[A-Za-z0-9_\-.~%]{12,}@/i },
  { name: "Token in URL query", regex: /[?&](?:access_token|auth|key|token|api_key)=[A-Za-z0-9_\-.~%]{16,}/i },
  { name: "Notion link", regex: /notion\.(?:so|site|com)\//i },
  { name: "Linear link", regex: /linear\.app\//i },
  {
    name: "Email address",
    regex: /(?<![:/])\b[A-Za-z0-9._%+-]+@(?!example\.(?:com|org)\b)[A-Za-z0-9.-]+\.[a-z]{2,}\b/,
  },
];

const BASE64_DATA_URI =
  /data:[a-z0-9.+-]+\/[a-z0-9.+-]+(?:;[a-z0-9.+_-]+=[a-z0-9.+_-]+)*;base64,[A-Za-z0-9+/=]+/gi;

const SKIP_DIRS = new Set([".git", "node_modules"]);

export interface SweepHit {
  file: string;
  line: number;
  name: string;
  match: string;
}

export function stripBase64DataUris(text: string): string {
  return text.replace(BASE64_DATA_URI, (match) => {
    const newlines = match.match(/\n/g)?.length ?? 0;
    return `data:stripped${"\n".repeat(newlines)}`;
  });
}

function isPublicRegistryUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && url.host === NPM_REGISTRY_HOST && !url.username && !url.password;
}

/** Resolved URLs in a lockfile that are not https on the public npm registry. Workspace links are relative and allowed. */
export function foreignResolvedUrls(lockfileText: string): string[] {
  const foreign: string[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, nested] of Object.entries(value)) {
        if (key === "resolved" && typeof nested === "string") {
          if (nested.includes(":") && !isPublicRegistryUrl(nested)) foreign.push(nested);
        } else {
          visit(nested);
        }
      }
    }
  };
  visit(JSON.parse(lockfileText) as unknown);
  return foreign;
}

function firstMatch(regex: RegExp, text: string): RegExpExecArray | null {
  regex.lastIndex = 0;
  return regex.exec(text);
}

function scanText(file: string, rawText: string, deny: string[]): SweepHit[] {
  const hits: SweepHit[] = [];
  const text = stripBase64DataUris(rawText);
  for (const { name, regex } of PATTERNS) {
    const pathMatch = firstMatch(regex, file);
    if (pathMatch) {
      hits.push({ file, line: 0, name: `${name} in file path`, match: pathMatch[0] });
    }
    const match = firstMatch(regex, text);
    if (match) {
      const line = text.slice(0, match.index).split("\n").length;
      hits.push({ file, line, name, match: match[0] });
    }
  }
  if (deny.length > 0) {
    const lines = text.split("\n");
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? "";
      for (const word of deny) {
        if (line.toLowerCase().includes(word.toLowerCase())) {
          hits.push({ file, line: index + 1, name: `denied word '${word}'`, match: word });
        }
      }
    }
  }
  if (file === "package-lock.json" || file.endsWith("/package-lock.json") || file.endsWith("\\package-lock.json")) {
    let foreign: string[];
    try {
      foreign = foreignResolvedUrls(rawText);
    } catch {
      hits.push({ file, line: 0, name: "Lockfile is not valid JSON", match: "" });
      return hits;
    }
    for (const url of foreign) {
      const line = rawText.slice(0, Math.max(rawText.indexOf(url), 0)).split("\n").length;
      hits.push({
        file,
        line,
        name: `Package not resolved from https://${NPM_REGISTRY_HOST}`,
        match: url,
      });
    }
  }
  return hits;
}

export function listGitFiles(cwd: string): string[] {
  const output = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd,
    encoding: "utf8",
  });
  return output.split("\n").filter((file) => file && !file.startsWith("node_modules/"));
}

function walkFiles(root: string): string[] {
  const files: string[] = [];
  const visit = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        files.push(path.relative(root, full).split(path.sep).join("/"));
        continue;
      }
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile()) files.push(path.relative(root, full).split(path.sep).join("/"));
    }
  };
  visit(root);
  files.sort();
  return files;
}

export function sweep(options: { cwd?: string; dir?: string; deny?: string[] } = {}): {
  files: string[];
  hits: SweepHit[];
} {
  const deny = options.deny ?? [];
  const dir = options.dir;
  const cwd = options.cwd ?? process.cwd();
  const root = dir ? path.resolve(dir) : cwd;
  const files = dir ? walkFiles(root) : listGitFiles(cwd);
  const hits: SweepHit[] = [];
  for (const file of files) {
    const text = readText(path.join(root, file));
    if (text === null) continue;
    hits.push(...scanText(file, text, deny));
  }
  return { files, hits };
}

export function formatHits(hits: SweepHit[]): string {
  return hits.map((hit) => `error: ${hit.file}:${hit.line}: ${hit.name}: ${hit.match}`).join("\n");
}

export function runSafetySweep(options: { cwd?: string; dir?: string; deny?: string[] }): {
  code: number;
  stdout: string;
  stderr: string;
} {
  const { files, hits } = sweep(options);
  if (hits.length > 0) {
    return {
      code: 1,
      stdout: "",
      stderr: `${formatHits(hits)}\n${hits.length} hit(s)\n`,
    };
  }
  const scope = options.dir ? path.resolve(options.dir) : (options.cwd ?? process.cwd());
  return {
    code: 0,
    stdout: `ok: no secrets, private links, or denied words found (${files.length} files in ${scope})\n`,
    stderr: "",
  };
}

function main(argv: string[]): number {
  const target = positionalArg(argv);
  const deny = readDeny(argv);
  try {
    const result = runSafetySweep(target ? { dir: path.resolve(target), deny } : { cwd: process.cwd(), deny });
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

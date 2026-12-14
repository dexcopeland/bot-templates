/**
 * Check catalog.json, template packages, vendored skills, the plugin copy,
 * and each template against the agent template standard.
 */
import path from "node:path";
import { ROOT, isDirectRun, readCatalog, validateRepository } from "./catalog.ts";
import { syncPlugin } from "./sync-plugin.ts";
import { WORKED_EXAMPLE_REL } from "../skills/agent-template-standard/scripts/common.ts";
import { validateTemplateDir } from "../skills/agent-template-standard/scripts/validate-template.ts";

export interface RepoReport {
  errors: string[];
  warnings: string[];
}

export function collectProblems(root: string): RepoReport {
  const errors = validateRepository(root);
  const warnings: string[] = [];
  const plugin = syncPlugin(root, false);
  errors.push(...plugin.problems);

  const loaded = readCatalog(root);
  if (loaded.catalog) {
    for (const template of loaded.catalog.templates) {
      const report = validateTemplateDir(path.join(root, template.path));
      for (const item of report.errors) errors.push(`${template.path}: ${item}`);
      for (const item of report.warnings) warnings.push(`${template.path}: ${item}`);
    }
  }
  const worked = path.join(root, WORKED_EXAMPLE_REL);
  const workedReport = validateTemplateDir(worked);
  if (!(workedReport.errors.length === 1 && workedReport.errors[0]?.endsWith("is not a folder"))) {
    for (const item of workedReport.errors) errors.push(`${WORKED_EXAMPLE_REL}: ${item}`);
    for (const item of workedReport.warnings) warnings.push(`${WORKED_EXAMPLE_REL}: ${item}`);
  }
  return { errors, warnings };
}

function main(): number {
  const report = collectProblems(ROOT);
  for (const item of report.warnings) console.log(`warn:  ${item}`);
  if (report.errors.length > 0) {
    for (const item of report.errors) console.error(`error: ${item}`);
    console.error(`${report.errors.length} error(s)`);
    return 1;
  }
  const loaded = readCatalog(ROOT);
  const templates = loaded.catalog?.templates.length ?? 0;
  const skills = loaded.catalog?.skills.length ?? 0;
  console.log(`ok: ${templates} template(s), ${skills} skill(s)`);
  return 0;
}

if (isDirectRun(import.meta.url)) process.exitCode = main();

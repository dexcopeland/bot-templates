/**
 * Copy the canonical agent-template-standard skill into the Cursor plugin.
 * The plugin directory cannot point outside itself, so the copy is checked in
 * and this script fails when the two trees differ.
 */
import fs from "node:fs";
import path from "node:path";
import {
  PLUGIN_SKILL_DEST,
  PLUGIN_SKILL_SOURCE,
  ROOT,
  SKILL_SCAFFOLD,
  SKELETON_TEMPLATE,
  copyTree,
  describeTreeDiff,
  isDirectRun,
  safeJoin,
  symlinkBlocking,
} from "./catalog.ts";

export function syncPath(
  root: string,
  sourceRel: string,
  destRel: string,
  write: boolean,
): { problems: string[]; actions: string[] } {
  const problems: string[] = [];
  const actions: string[] = [];
  let source: string;
  let destination: string;
  try {
    source = safeJoin(root, sourceRel);
    destination = safeJoin(root, destRel);
  } catch (err) {
    return { problems: [err instanceof Error ? err.message : String(err)], actions };
  }
  if (!fs.existsSync(source)) {
    return { problems: [`${sourceRel} is missing`], actions };
  }
  const blocked = symlinkBlocking(root, source) ?? symlinkBlocking(root, destination);
  if (blocked) {
    return {
      problems: [`${destRel} is a symlink or sits under one (${path.basename(blocked)}). Refusing to replace it.`],
      actions,
    };
  }
  const diff = describeTreeDiff(source, destination);
  if (diff === null) return { problems, actions };
  if (!write) {
    return {
      problems: [`${destRel} does not match ${sourceRel} (${diff}). Run npm run sync-plugin.`],
      actions,
    };
  }
  copyTree(source, destination);
  actions.push(`copied ${sourceRel} -> ${destRel}`);
  return { problems, actions };
}

export function syncPlugin(root: string, write: boolean): { problems: string[]; actions: string[] } {
  const skill = syncPath(root, PLUGIN_SKILL_SOURCE, PLUGIN_SKILL_DEST, write);
  const scaffold = syncPath(root, SKILL_SCAFFOLD, SKELETON_TEMPLATE, write);
  return {
    problems: [...skill.problems, ...scaffold.problems],
    actions: [...skill.actions, ...scaffold.actions],
  };
}

function main(argv: string[]): number {
  const check = argv.includes("--check");
  const { problems, actions } = syncPlugin(ROOT, !check);
  for (const action of actions) console.log(action);
  if (problems.length > 0) {
    for (const item of problems) console.error(`error: ${item}`);
    console.error(`${problems.length} error(s)`);
    return 1;
  }
  if (check) console.log("ok");
  else if (actions.length === 0) console.log("plugin copy and template skeleton already match");
  return 0;
}

if (isDirectRun(import.meta.url)) process.exitCode = main(process.argv.slice(2));

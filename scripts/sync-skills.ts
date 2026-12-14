/**
 * Copy canonical skills into the templates that list them.
 *
 * skills/<id>/ is the source of truth. This writes each listed skill into
 * templates/<domain>/<template-id>/skills/<id>/ and removes vendored skill
 * folders that a template no longer lists. Local skills named in template.json
 * and absent from the catalog stay in place.
 */
import { ROOT, isDirectRun, syncRepository } from "./catalog.ts";

function main(argv: string[]): number {
  const check = argv.includes("--check");
  const { problems, actions } = syncRepository(ROOT, !check);
  for (const action of actions) console.log(action);
  if (problems.length > 0) {
    for (const item of problems) console.error(`error: ${item}`);
    console.error(`${problems.length} error(s)`);
    return 1;
  }
  if (check) console.log("ok");
  else if (actions.length === 0) console.log("skill copies already match");
  return 0;
}

if (isDirectRun(import.meta.url)) process.exitCode = main(process.argv.slice(2));

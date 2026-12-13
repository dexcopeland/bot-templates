import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { ROOT, readCatalog } from "../scripts/catalog.ts";
import { collectProblems } from "../scripts/validate.ts";
import { renderRecipe } from "../skills/agent-template-standard/scripts/build-recipe.ts";
import { WORKED_EXAMPLE_REL, readText } from "../skills/agent-template-standard/scripts/common.ts";
import { sweep } from "../skills/agent-template-standard/scripts/safety-sweep.ts";

test("the repository validates with no errors or warnings", () => {
  const report = collectProblems(ROOT);
  assert.deepEqual(report.errors, [], report.errors.join("\n"));
  assert.deepEqual(report.warnings, [], report.warnings.join("\n"));
});

test("catalog templates and the worked example match their generated recipes", () => {
  const loaded = readCatalog(ROOT);
  assert.ok(loaded.catalog);
  const folders = [
    ...(loaded.catalog?.templates.map((entry) => entry.path) ?? []),
    WORKED_EXAMPLE_REL,
  ];
  for (const relative of folders) {
    const folder = path.join(ROOT, relative);
    assert.equal(readText(path.join(folder, "recipe.json")), renderRecipe(folder), relative);
  }
});

test("the repository safety sweep is clean", () => {
  const result = sweep({ cwd: ROOT });
  assert.deepEqual(
    result.hits.map((hit) => `${hit.file}:${hit.line}:${hit.name}`),
    [],
  );
});

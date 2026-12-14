import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../scripts/catalog.ts";
import { WORKED_EXAMPLE_REL } from "../skills/agent-template-standard/scripts/common.ts";
import { recipeShapeErrors } from "../skills/agent-template-standard/scripts/validate-template.ts";

test("recipe.schema.json is draft 2020-12 and the worked example conforms", () => {
  const schemaPath = path.join(ROOT, "skills/agent-template-standard/recipe.schema.json");
  const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8")) as { $schema: string };
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  const recipePath = path.join(ROOT, WORKED_EXAMPLE_REL, "recipe.json");
  const raw = fs.readFileSync(recipePath, "utf8");
  assert.ok(Buffer.byteLength(raw, "utf8") < 512 * 1024);
  const recipe: unknown = JSON.parse(raw);
  assert.deepEqual(recipeShapeErrors(recipe), []);
});

test("example-assistant recipe keeps the checklist format helper", () => {
  const recipePath = path.join(ROOT, "templates/example/example-assistant/recipe.json");
  const recipe = JSON.parse(fs.readFileSync(recipePath, "utf8")) as {
    skills: Array<{ name: string; content: string; files?: Array<{ path: string; content: string }> }>;
  };
  assert.deepEqual(recipeShapeErrors(recipe), []);
  const skill = recipe.skills.find((item) => item.name === "example-checklist");
  assert.ok(skill);
  const format = skill.files?.find((file) => file.path === "references/format.md");
  assert.ok(format);
  assert.match(format.content, /checkbox|\[ \]/);
  assert.match(skill.content, /references\/format.md/);
  assert.ok(skill.content.includes(format.content));
});

test("recipeShapeErrors reports a getting-started skill that is not installed", () => {
  const errors = recipeShapeErrors({
    profile: { name: "Desk", description: "A desk bot." },
    memory: [{ kind: "profile", content: "Answer only from the note." }],
    skills: [{ name: "other", description: "Use when asked.", content: "Do the job." }],
    routines: [],
    plugins: [],
    gettingStarted: { skill: "getting-started" },
  });
  assert.ok(errors.some((item) => item.includes("gettingStarted")), errors.join("\n"));
});

test("recipeShapeErrors rejects a helper path that leaves the skill folder", () => {
  const errors = recipeShapeErrors({
    profile: { name: "Desk", description: "A desk bot." },
    memory: [{ kind: "profile", content: "Answer only from the note." }],
    skills: [
      {
        name: "checklist",
        description: "Use when asked.",
        content: "Secret text that should not count.",
        files: [{ path: "../secret.md", content: "Secret text that should not count." }],
      },
    ],
    routines: [],
    plugins: [],
  });
  assert.ok(errors.some((item) => item.includes("inside the skill folder")), errors.join("\n"));
});

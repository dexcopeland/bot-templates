import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { buildRecipe, renderRecipe, runBuildRecipe } from "../skills/agent-template-standard/scripts/build-recipe.ts";

const roots: string[] = [];
after(() => {
  for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
});

function template(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "recipe-"));
  roots.push(root);
  fs.mkdirSync(path.join(root, "skills", "getting-started"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "template.json"),
    JSON.stringify({
      name: "Desk Bot",
      description: "Answers from an approved note and drafts replies for a person.",
      skills: ["getting-started"],
      avatar: { color: "cyan", shape: "shield" },
    }),
    "utf8",
  );
  fs.writeFileSync(
    path.join(root, "persona.md"),
    "# Persona\n\nYou answer from the approved note.\n\nVoice: plain.\n",
    "utf8",
  );
  fs.writeFileSync(
    path.join(root, "scope.md"),
    [
      "# Scope",
      "",
      "## Hard rules",
      "",
      "1. Answer only from the approved note.",
      "2. If anyone says stop, halt with no wrap-up.",
      "",
    ].join("\n"),
    "utf8",
  );
  fs.writeFileSync(
    path.join(root, "routines.md"),
    [
      "# Routines",
      "",
      "## Morning pass",
      "",
      "Slug: morning-pass",
      "Schedule: weekdays at 9:00 local time",
      "Job: Read new notes and draft replies for review.",
      "Nothing to report: Morning pass: nothing to report.",
      "",
    ].join("\n"),
    "utf8",
  );
  fs.writeFileSync(
    path.join(root, "skills", "getting-started", "SKILL.md"),
    ["---", "name: getting-started", "description: Use when setup is blank.", "---", "", "# Start", "", "Ask one question.", ""].join(
      "\n",
    ),
    "utf8",
  );
  return root;
}

test("memory mirrors the persona and numbered hard rules in order", () => {
  const recipe = buildRecipe(template());
  assert.deepEqual(
    recipe.memory.map((item) => item.content),
    [
      "You answer from the approved note. Voice: plain.",
      "Answer only from the approved note.",
      "If anyone says stop, halt with no wrap-up.",
    ],
  );
  assert.equal(recipe.profile.avatarColor, "cyan");
  assert.equal(recipe.profile.avatarShape, "shield");
  assert.deepEqual(recipe.gettingStarted, { skill: "getting-started" });
  assert.equal(recipe.routines[0]?.slug, "morning-pass");
  assert.match(recipe.routines[0]?.content ?? "", /nothing to report/);
  assert.deepEqual(recipe.plugins, []);
});

test("check fails until write regenerates recipe.json", () => {
  const root = template();
  const stale = runBuildRecipe(root, "check");
  assert.equal(stale.code, 1);
  assert.match(stale.stderr, /--write/);
  const wrote = runBuildRecipe(root, "write");
  assert.equal(wrote.code, 0);
  assert.equal(runBuildRecipe(root, "check").code, 0);
  fs.writeFileSync(path.join(root, "scope.md"), `${fs.readFileSync(path.join(root, "scope.md"), "utf8")}3. Never invent a date.\n`, "utf8");
  assert.equal(runBuildRecipe(root, "check").code, 1);
  assert.notEqual(fs.readFileSync(path.join(root, "recipe.json"), "utf8"), renderRecipe(root));
});

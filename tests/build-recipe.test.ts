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
  assert.equal(recipe.skills[0]?.files, undefined);
  assert.deepEqual(recipe.plugins, []);
});

test("linked helper files are stored and repeated in the skill text", () => {
  const root = template();
  const skillDir = path.join(root, "skills", "checklist");
  fs.mkdirSync(path.join(skillDir, "references"), { recursive: true });
  fs.writeFileSync(
    path.join(skillDir, "SKILL.md"),
    [
      "---",
      "name: checklist",
      "description: Use when a checklist is requested.",
      "---",
      "",
      "# Checklist",
      "",
      "Read [references/format.md](references/format.md).",
      "Also see [references/extra.md](references/extra.md).",
      "Skip [escape](../outside.md) and [web](https://example.com/note).",
      "",
    ].join("\n"),
    "utf8",
  );
  fs.writeFileSync(path.join(skillDir, "references", "format.md"), "Each line starts with a checkbox.\n", "utf8");
  fs.writeFileSync(path.join(skillDir, "references", "extra.md"), "More detail is in [nested.md](nested.md).\n", "utf8");
  fs.writeFileSync(path.join(skillDir, "references", "nested.md"), "Nested helper text.\n", "utf8");
  fs.writeFileSync(path.join(root, "outside.md"), "Do not include this.\n", "utf8");
  const meta = JSON.parse(fs.readFileSync(path.join(root, "template.json"), "utf8")) as { skills: string[] };
  meta.skills = ["checklist"];
  fs.writeFileSync(path.join(root, "template.json"), JSON.stringify(meta), "utf8");

  const recipe = buildRecipe(root);
  const skill = recipe.skills[0];
  assert.ok(skill);
  assert.deepEqual(
    skill.files?.map((file) => file.path),
    ["references/extra.md", "references/format.md", "references/nested.md"],
  );
  assert.equal(skill.files?.[1]?.content, "Each line starts with a checkbox.");
  assert.match(skill.content, /Save this as references\/format.md/);
  assert.match(skill.content, /Each line starts with a checkbox\./);
  assert.match(skill.content, /Nested helper text\./);
  assert.doesNotMatch(skill.content, /Do not include this/);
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

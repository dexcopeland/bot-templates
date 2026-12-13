import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { HOST_PRODUCT_PATTERN, SKILL_FIELDS, TEMPLATE_FIELDS, syncRepository, validateRepository } from "../scripts/catalog.ts";
import { HOST_NAMES } from "../skills/agent-template-standard/scripts/common.ts";

function writeSchema(root: string): void {
  const schema = {
    $defs: {
      skill: { required: [...SKILL_FIELDS] },
      template: { required: [...TEMPLATE_FIELDS] },
    },
  };
  fs.writeFileSync(path.join(root, "catalog.schema.json"), JSON.stringify(schema), "utf8");
}

function writeFixture(root: string): void {
  const skill = path.join(root, "skills", "demo");
  fs.mkdirSync(path.join(skill, "references"), { recursive: true });
  fs.writeFileSync(
    path.join(skill, "SKILL.md"),
    [
      "---",
      "name: demo",
      "description: Demo skill used by the validator self-test.",
      "---",
      "",
      "# Demo",
      "",
      "EXAMPLE. Read [references/note.md](references/note.md).",
      "",
    ].join("\n"),
    "utf8",
  );
  fs.writeFileSync(path.join(skill, "references", "note.md"), "# Note\n\nOne step.\n", "utf8");
  fs.writeFileSync(path.join(root, "skills", "README.md"), "# Skills\n", "utf8");

  const template = path.join(root, "templates", "example", "demo-bot");
  fs.mkdirSync(path.join(template, "skills"), { recursive: true });
  fs.cpSync(skill, path.join(template, "skills", "demo"), { recursive: true });
  fs.writeFileSync(path.join(template, "skills", "README.md"), "Bundled copies.\n", "utf8");
  const readme = [
    "# Demo Bot",
    "",
    "EXAMPLE. See persona.md, scope.md, tools.md, routines.md, prompts.md, grok-bot.md, and other-platforms.md.",
    "",
    "Skills live in skills/. The fallback uses recipe.json.",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(template, "README.md"), readme, "utf8");
  for (const [name, body] of [
    ["persona.md", "You answer with a checklist.\n"],
    ["scope.md", "Stay on the checklist.\n"],
    ["tools.md", "No tools.\n"],
    ["routines.md", "No schedule.\n"],
    ["prompts.md", "Make a checklist for packing.\n"],
    ["checks.md", "Trial cases.\n"],
    ["grok-bot.md", "Grok Bot uses persona.md.\n"],
    ["other-platforms.md", "Claude uses persona.md.\n"],
    ["CHANGELOG.md", "# Changelog\n"],
  ] as const) {
    fs.writeFileSync(path.join(template, name), body, "utf8");
  }
  const templateMeta = {
    id: "demo-bot",
    name: "Demo Bot",
    description: "Sample bot used by the validator self-test.",
    domain: "example",
    domains: ["example"],
    skills: ["demo"],
    example: true,
  };
  fs.writeFileSync(path.join(template, "template.json"), `${JSON.stringify(templateMeta, null, 2)}\n`, "utf8");
  const catalog = {
    $schema: "./catalog.schema.json",
    version: 1,
    skills: [
      {
        id: "demo",
        name: "Demo",
        description: "Sample skill used by the validator self-test.",
        domains: ["example"],
        path: "skills/demo",
        example: true,
      },
    ],
    templates: [{ ...templateMeta, path: "templates/example/demo-bot" }],
  };
  fs.writeFileSync(path.join(root, "catalog.json"), `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
  writeSchema(root);
}

const tempRoots: string[] = [];
after(() => {
  for (const root of tempRoots) fs.rmSync(root, { recursive: true, force: true });
});

function tempRepo(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bot-templates-"));
  tempRoots.push(root);
  writeFixture(root);
  return root;
}

test("host product patterns stay aligned", () => {
  assert.equal(HOST_NAMES.source, HOST_PRODUCT_PATTERN.source);
  assert.equal(HOST_NAMES.flags, HOST_PRODUCT_PATTERN.flags);
});

test("a complete fixture passes", () => {
  const found = validateRepository(tempRepo());
  assert.deepEqual(found, []);
});

test("skill drift is reported and sync repairs it", () => {
  const root = tempRepo();
  const nested = path.join(root, "templates", "example", "demo-bot", "skills", "demo", "SKILL.md");
  fs.writeFileSync(nested, `${fs.readFileSync(nested, "utf8")}changed\n`, "utf8");
  const drifted = validateRepository(root);
  assert.ok(drifted.some((item) => item.includes("does not match")), drifted.join(" | "));

  const synced = syncRepository(root, true);
  assert.deepEqual(synced.problems, []);
  assert.ok(synced.actions.some((item) => item.startsWith("copied ")), synced.actions.join(" | "));
  assert.deepEqual(validateRepository(root), []);
});

test("a host product in persona.md is reported", () => {
  const root = tempRepo();
  const persona = path.join(root, "templates", "example", "demo-bot", "persona.md");
  fs.writeFileSync(persona, `${fs.readFileSync(persona, "utf8")}Use Grok Bot.\n`, "utf8");
  const found = validateRepository(root);
  assert.ok(found.some((item) => item.includes("host product")), found.join(" | "));
});

test("an unlinked helper is reported", () => {
  const root = tempRepo();
  fs.writeFileSync(path.join(root, "skills", "demo", "extra.md"), "orphan\n", "utf8");
  const found = validateRepository(root);
  assert.ok(found.some((item) => item.includes("extra.md") && item.includes("SKILL.md")), found.join(" | "));
});

test("template.json may add standard card fields", () => {
  const root = tempRepo();
  const metaPath = path.join(root, "templates", "example", "demo-bot", "template.json");
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as Record<string, unknown>;
  meta.version = "1.0.0";
  meta.status = "draft";
  meta.license = "MIT";
  meta.credits = ["Sample"];
  meta.avatar = { color: "gray", shape: "square" };
  fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`, "utf8");
  assert.deepEqual(validateRepository(root), []);
});

test("template.json rejects unknown fields", () => {
  const root = tempRepo();
  const metaPath = path.join(root, "templates", "example", "demo-bot", "template.json");
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as Record<string, unknown>;
  meta.owner = "someone";
  fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`, "utf8");
  const found = validateRepository(root);
  assert.ok(found.some((item) => item.includes("unknown fields")), found.join(" | "));
});

test("a local getting-started skill is kept", () => {
  const root = tempRepo();
  const template = path.join(root, "templates", "example", "demo-bot");
  const local = path.join(template, "skills", "getting-started");
  fs.mkdirSync(local, { recursive: true });
  fs.writeFileSync(
    path.join(local, "SKILL.md"),
    ["---", "name: getting-started", "description: Use when setup is blank.", "---", "", "# Start", ""].join("\n"),
    "utf8",
  );
  const metaPath = path.join(template, "template.json");
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as { skills: string[] };
  meta.skills = ["getting-started", "demo"];
  fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`, "utf8");

  const checked = syncRepository(root, false);
  assert.ok(!checked.problems.some((item) => item.includes("getting-started")), checked.problems.join(" | "));
  const written = syncRepository(root, true);
  assert.ok(fs.existsSync(path.join(local, "SKILL.md")));
  assert.ok(!written.actions.some((item) => item.includes("getting-started")), written.actions.join(" | "));
  assert.deepEqual(validateRepository(root), []);
});

test("symlink deletion is refused", () => {
  const root = tempRepo();
  const canonical = path.join(root, "skills", "demo");
  const marker = path.join(canonical, "SKILL.md");
  const before = fs.readFileSync(marker, "utf8");
  const link = path.join(root, "templates", "example", "demo-bot", "skills", "removed-skill");
  fs.symlinkSync(canonical, link, "dir");
  const synced = syncRepository(root, true);
  assert.equal(fs.readFileSync(marker, "utf8"), before);
  assert.ok(fs.lstatSync(link).isSymbolicLink());
  assert.ok(synced.problems.some((item) => item.includes("symlink")), synced.problems.join(" | "));
  assert.ok(!synced.actions.some((item) => item.startsWith("removed ")), synced.actions.join(" | "));
});

test("a missing helper link fails after sync", () => {
  const root = tempRepo();
  const skillMd = path.join(root, "skills", "demo", "SKILL.md");
  fs.writeFileSync(skillMd, `${fs.readFileSync(skillMd, "utf8")}\nSee [missing helper](references/missing.md).\n`, "utf8");
  const synced = syncRepository(root, true);
  assert.deepEqual(synced.problems, [], synced.problems.join(" | "));
  const found = validateRepository(root);
  assert.ok(
    found.some((item) => item.includes("references/missing.md") && item.includes("missing")),
    found.join(" | "),
  );
});

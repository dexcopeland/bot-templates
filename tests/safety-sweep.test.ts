import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { foreignResolvedUrls, runSafetySweep, sweep } from "../skills/agent-template-standard/scripts/safety-sweep.ts";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "safety-sweep-"));
after(() => fs.rmSync(root, { recursive: true, force: true }));

fs.writeFileSync(path.join(root, "gitconfig"), "");
process.env.GIT_CONFIG_GLOBAL = path.join(root, "gitconfig");
process.env.GIT_CONFIG_NOSYSTEM = "1";

const joined = (...parts: string[]) => parts.join("");

function repo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(root, "repo-"));
  execFileSync("git", ["init"], { cwd: dir, stdio: "ignore" });
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text, "utf8");
  }
  return dir;
}

const planted: Array<[string, string]> = [
  ["API token", joined("ghp", "_", "A1b2".repeat(9))],
  ["API token", joined("github", "_pat_", "A1b2".repeat(8))],
  ["xAI API key", joined("xai", "-", "A1b2".repeat(10))],
  ["JSON Web Token", joined("eyJ", "hbGciOiJIUzI1NiJ9.", "eyJ", "zdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnop")],
  ["Slack webhook", joined("https://hooks.", "slack.com/services/T1/B1/abc")],
  ["Slack workspace link", joined("https://acme.", "slack.com/archives/C1/p1700000000")],
  ["Linear link", joined("https://linear", ".app/team/issue/GRC-12")],
  ["Notion link", joined("https://www.notion", ".so/workspace/doc-123")],
  ["Credential in URL", joined("https://x-access-token:", "a1b2".repeat(8), "@github.com/org/repo.git")],
  ["Token in URL query", joined("https://github.com/org/repo.git?access_", "token=", "a1b2".repeat(8))],
  ["Slack channel or user id", joined("W0", "123ABCDE9")],
  ["Email address", joined("owner@", "internal.example")],
];

test("a folder without planted values is clean", () => {
  const result = runSafetySweep({
    dir: repo({ "README.md": "A public note. https://user:secret@example.com/ stays a short placeholder.\n" }),
  });
  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /no secrets/);
});

test("ignores base64 data URIs and still scans the surrounding text", () => {
  const clean = `<style>@font-face{src:url(data:font/woff;base64,AAA/${joined("W0", "GQ6UXSBR")}+BBB)}</style><p>Hello</p>\n`;
  assert.equal(runSafetySweep({ dir: repo({ "deck.html": clean }) }).code, 0);
  const dirty = `<style>@font-face{src:url(data:font/woff;base64,AAAA)}</style><p>${joined("W0", "123ABCDE9")}</p>\n`;
  const result = runSafetySweep({ dir: repo({ "deck.html": dirty }) });
  assert.equal(result.code, 1);
  assert.match(result.stderr, /deck\.html:1: Slack channel or user id/);
});

for (const [name, value] of planted) {
  test(`exits 1 on ${name}`, () => {
    const result = runSafetySweep({ dir: repo({ "notes.md": `intro\n${value}\n` }) });
    assert.equal(result.code, 1, result.stdout);
    assert.match(result.stderr, new RegExp(`notes\\.md:2: ${name}:`));
  });
}

function lockfile(resolved: string): string {
  return JSON.stringify(
    {
      name: "demo",
      lockfileVersion: 3,
      packages: {
        "": { name: "demo" },
        "node_modules/left-pad": { version: "1.3.0", resolved },
      },
    },
    null,
    2,
  );
}

test("accepts a package resolved from the public npm registry", () => {
  const result = runSafetySweep({
    dir: repo({ "package-lock.json": lockfile("https://registry.npmjs.org/left-pad/-/left-pad-1.3.0.tgz") }),
  });
  assert.equal(result.code, 0, result.stderr);
});

test("rejects a package resolved from another registry", () => {
  const result = runSafetySweep({
    dir: repo({ "package-lock.json": lockfile("https://npm.internal.example/left-pad/-/left-pad-1.3.0.tgz") }),
  });
  assert.equal(result.code, 1);
  assert.match(result.stderr, /Package not resolved from https:\/\/registry\.npmjs\.org/);
});

test("rejects a token query inside a lockfile", () => {
  const resolved = joined(
    "https://registry.npmjs.org/left-pad/-/left-pad-1.3.0.tgz?access_",
    "token=",
    "a1b2".repeat(8),
  );
  const result = runSafetySweep({ dir: repo({ "package-lock.json": lockfile(resolved) }) });
  assert.equal(result.code, 1);
  assert.match(result.stderr, /Token in URL query/);
});

test("foreignResolvedUrls rejects plain http, other hosts, and userinfo", () => {
  const withUser = joined("https://user:pass@", "registry.npmjs.org/d/-/d-1.0.0.tgz");
  const gitUrl = joined("git+ssh://git@", "github.com/org/f.git#abc");
  const lock = JSON.stringify({
    packages: {
      "node_modules/a": { resolved: "https://registry.npmjs.org/a/-/a-1.0.0.tgz" },
      "node_modules/b": { resolved: "http://registry.npmjs.org/b/-/b-1.0.0.tgz" },
      "node_modules/c": { resolved: "https://registry.npmjs.org.evil.example/c/-/c-1.0.0.tgz" },
      "node_modules/d": { resolved: withUser },
      "node_modules/e": { resolved: "agents/e", link: true },
      "node_modules/f": { resolved: gitUrl },
    },
  });
  assert.deepEqual(foreignResolvedUrls(lock), [
    "http://registry.npmjs.org/b/-/b-1.0.0.tgz",
    "https://registry.npmjs.org.evil.example/c/-/c-1.0.0.tgz",
    withUser,
    gitUrl,
  ]);
});

test("sweep lists every hit in a directory", () => {
  const dir = repo({ "a.md": planted[0]?.[1] ?? "", "b.md": planted[6]?.[1] ?? "" });
  const result = sweep({ dir });
  assert.deepEqual(result.files.sort(), ["a.md", "b.md"]);
  assert.deepEqual(
    result.hits.map((hit) => `${hit.file}:${hit.name}`),
    ["a.md:API token", "b.md:Linear link"],
  );
});

test("deny flags a word in directory mode", () => {
  const result = runSafetySweep({
    dir: repo({ "notes.md": "Client code name FictionalClient appears here.\n" }),
    deny: ["FictionalClient"],
  });
  assert.equal(result.code, 1);
  assert.match(result.stderr, /denied word 'FictionalClient'/);
});

test("git mode scans untracked files", () => {
  const dir = repo({ "notes.md": `intro\n${joined("ghp", "_", "A1b2".repeat(9))}\n` });
  const result = runSafetySweep({ cwd: dir });
  assert.equal(result.code, 1, result.stdout);
  assert.match(result.stderr, /API token/);
});

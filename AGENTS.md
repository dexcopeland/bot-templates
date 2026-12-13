# Agent instructions

This repository publishes domain-specific bot templates and skills from Dex Copeland. A template is a persona, a skill bundle, guardrails, and setup notes for one bot.

Grok Bot is the primary host. The same folder can be installed as a persona on Claude Projects, ChatGPT custom GPTs, Cursor, Claude Code, or any system-prompt agent.

Entries with `"example": true` are samples of the layout. Use one only when the user asked for the example or for a sample of this format.

The agent template standard is the skill `agent-template-standard`. Use it when packaging, converting, reviewing, or versioning a template. Its practices follow Ethan Troy's public repository ethanolivertroy/grok-grc-agent-starter (MIT). Describe those practices in your own words. Credit that repository when a template reuses the pattern.

## Find a template

1. Read `catalog.json` at the repository root. In a checkout, read the local file. To fetch the default branch without cloning, start at `https://raw.githubusercontent.com/dexcopeland/bot-templates/main/catalog.json`. Other files are that same prefix plus a repo path, such as `templates/example/example-assistant/persona.md` or `templates/example/example-assistant/skills/example-checklist/SKILL.md`.
2. Choose an entry in `templates` by `id`, `description`, `domain`, or `domains`.
3. Open `path`. It is always `templates/<domain>/<id>/`.

If the user names a skill, read `skills` in `catalog.json`. `path` there is the canonical skill for authors. To install a skill as part of a bot, use a template that lists that skill, and read the copy inside the template.

## Install a template

The template directory is complete. Read skills from `<template>/skills/`.

1. Read `template.json` for `name`, `description`, `skills`, `version`, `status`, `license`, and `example`.
2. Read `README.md` in the template. It includes a fallback prompt that points at `recipe.json` when a share link is missing. This repository has not verified that a host import accepts `recipe.json`. If the import does not, build from the markdown.
3. Read `persona.md`, `scope.md`, `tools.md`, `routines.md`, `prompts.md`, and `checks.md`.
4. For each id in `template.json` `skills`, read `skills/<id>/SKILL.md`. Then read every relative file that `SKILL.md` links. Those links cover the helper files in the skill folder. The generated recipe stores those helper files on the skill and repeats their text in the skill content.
5. For Grok Bot, follow `grok-bot.md`.
6. For any other host, follow `other-platforms.md`.

`persona.md`, `scope.md`, `tools.md`, `routines.md`, `prompts.md`, and `checks.md` describe the bot without naming a host product. Host steps stay in `grok-bot.md` and `other-platforms.md`.

Hard rules are the numbered list under `## Hard rules` in `scope.md`. The same sentences are copied into `recipe.json` memory. `checks.md` holds the trial cases: covered, gap, trap, injection, approval, and stop. A routine's `Nothing to report` line is the one-line reply when a run finds nothing to change.

## Layout

```text
catalog.json                          index of templates and skills
catalog.schema.json                   shape of catalog.json
AGENTS.md                             this file
llms.txt                              short map for agents
CONTRIBUTING.md                       authoring rules and the sync rule
package.json                          TypeScript scripts (Node 22)
skills/<skill-id>/SKILL.md            canonical skill
skills/<skill-id>/...                 helper files linked from SKILL.md
skills/agent-template-standard/       standard, schema, scripts, scaffold, worked example
templates/<domain>/<template-id>/     one self-contained bot package
  template.json                       card, version, status, license, credits
  README.md                           includes the recipe.json fallback prompt
  persona.md
  scope.md                            numbered hard rules
  tools.md
  routines.md                         Nothing to report on each routine
  prompts.md
  checks.md
  grok-bot.md
  other-platforms.md
  recipe.json                         generated; do not hand-edit
  CHANGELOG.md
  skills/README.md
  skills/<skill-id>/                  canonical copy or a local skill
  fixtures/                           optional fictional data
plugins/agent-template-kit/           Cursor plugin; standard skill is a synced copy
skeletons/skill/                      blank skill to copy
skeletons/template/                   blank template, synced from the skill scaffold
```

Suggested template domains are `grc`, `productivity`, `writing`, and `career`. `example` is reserved for samples.

## Authors

Edit a shared skill only in `skills/<id>/`. Run `npm run sync-skills` before you commit. Edit the agent template standard only in `skills/agent-template-standard/`, then run `npm run sync-plugin` so the plugin copy and `skeletons/template/` match.

After a template edit, run `npm run build-recipe -- <template-dir> --write`. `npm run validate` checks the catalog, the required files, vendored skills, recipe drift, and the safety sweep inputs the template validator covers. `npm test` and `npm run safety-sweep` belong in the same pass. Do not commit secrets, tokens, private links, or real channel ids.

The root `skills/` tree can move later to a plugin marketplace. Skill folders do not point at files outside themselves. Templates do not load skills from the root tree at install time.

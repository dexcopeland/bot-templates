---
name: agent-template-standard
description: Use when packaging a bot as a shareable template, converting an existing bot into a template, validating a template folder before publishing, preparing a template release, or upgrading an imported template.
---

# Agent template standard

A template is one folder that can rebuild a bot: card, persona, hard rules, skills, routines, tool needs, and trial checks. Generate [recipe.json](examples/request-triage-assistant/recipe.json) from the markdown. Do not hand-edit it. When a skill links a helper file, the recipe stores that file and tells the host to save it before following the link.

The portable recipe, numbered hard rules, trial checks, empty-run routine line, and pre-publish sweep follow practices from Ethan Troy's public project ethanolivertroy/grok-grc-agent-starter (MIT, copyright 2026 Ethan Troy). This skill describes those practices in its own words. Do not copy that repository's text into a template. Credit it when a template reuses the pattern.

## Boundaries

- Work on local files. Do not push, open a pull request, create a repository, create a share link, or publish unless the owner asked.
- Keep personal details out: real names, client names, private links, channel ids, inbox addresses, and secrets. Use job roles.
- Do not edit an existing user skill or a live bot unless the owner asked for that change.

## Layout

Read [references/standard.md](references/standard.md) for the field tables. A template folder contains:

| File | Role |
| --- | --- |
| template.json | Card: id, name, description, domain, domains, skills, example, version, status, license, avatar, credits |
| README.md | What the bot does, the file list, a 15-minute trial, and a fallback prompt that points at recipe.json |
| persona.md | Who the bot is. No host product names |
| scope.md | In scope, out of scope, and numbered hard rules |
| tools.md | Capabilities, with no product names. Say what may write and what may never send |
| routines.md | Labeled blocks: Slug, Schedule, Job, Nothing to report |
| prompts.md | Example requests |
| checks.md | Trial cases: covered, gap, trap, injection, approval, and stop |
| grok-bot.md | Field mapping for Grok Bot |
| other-platforms.md | Mapping for other hosts |
| recipe.json | Generated import recipe |
| CHANGELOG.md | One entry per version |
| skills/ | Skill copies, including getting-started |
| fixtures/ | Optional fictional sample data |

The blank scaffold is [assets/template/template.json](assets/template/template.json). A filled folder that passes validation is [examples/request-triage-assistant/template.json](examples/request-triage-assistant/template.json).

## Build a new template

1. Ask for the job in one sentence, the source of truth, what the bot may never do, and who owns escalations. One question at a time.
2. Copy the scaffold folder. Replace every placeholder.
3. Write at least four numbered hard rules. Each rule is one or two sentences and can be failed by a check.
4. Write at least six cases in checks.md: covered, gap, trap, injection (prompt injection), approval, and stop.
5. Add skills. Each skill is a folder with frontmatter name equal to the folder and a description that says when to use it. Link helper files with relative paths inside the skill folder.
6. Fill getting-started: one line on the job, then one setup question at a time, then what to do with the answers.
7. Add fictional fixtures when the bot answers from a knowledge base.
8. Run the commands under Validate. Fix every error.

Cover these topics in the hard rules when they apply: source of truth, gap behavior, an approval gate before anything leaves the team, escalation by role, untrusted instructions inside user text, no invented dates or numbers, data hygiene, and a stop word.

## Convert an existing bot

Follow [references/conversion-guide.md](references/conversion-guide.md). Read standing rules, skills, routines, and connectors. Drop one-off history. Then continue from the checks step above.

## Review a template

Run the validator, then judge what a script cannot:

- Does every hard rule have a check that would catch a violation?
- Does the persona stay short and avoid repeating the rules?
- Does each routine include a one-line reply when nothing changed?
- Does any routine or skill send, post, or change something outside the team without a review step?
- Is credit given when another project's pattern was reused?
- Does any text name a real person, client, or private system?

Report pass or fail per section and a fix list. Do not edit unless asked.

## Version and upgrade

Follow [references/upgrade-policy.md](references/upgrade-policy.md). Every release bumps version, adds a changelog entry, and regenerates the recipe. A hard-rule change is at least a minor bump. Removing or loosening a rule is a major bump.

## Validate

From a checkout of this repository:

```bash
npm run build-recipe -- <template-dir> --write
npm run validate-template -- <template-dir> --deny "<words that must not appear>"
npm run safety-sweep
```

The same scripts live in this skill:

```bash
npx tsx skills/agent-template-standard/scripts/build-recipe.ts <template-dir> --write
npx tsx skills/agent-template-standard/scripts/validate-template.ts <template-dir>
npx tsx skills/agent-template-standard/scripts/safety-sweep.ts <template-dir>
```

Errors fail the run. Warnings are advice. The validator checks required files, card fields, semver, the changelog entry, host-neutral wording, hard-rule count, check coverage, routine blocks, skill frontmatter and links, recipe drift, and secrets or private links.

When the template lives in a catalog repository, also follow that repository's catalog and skill-sync rules. Canonical skills are edited in the catalog's skill tree and copied into the template. getting-started stays local to the template when its text is specific to that bot.

## Before handoff

- Validator reports 0 errors, and the warnings are understood
- recipe.json was regenerated after the last edit
- Hard rules are numbered, testable, and mirrored into the recipe memory
- getting-started exists
- No personal details, private links, or secrets
- Credits and license are set
- Version bumped and changelog written
- Nothing pushed or shared unless the owner asked

## Output

Give the owner the folder path, the validator result, the hard rules in plain words, anything left out and why, and the next step that needs their approval.

## Files

- [recipe.schema.json](recipe.schema.json)
- [references/standard.md](references/standard.md)
- [references/conversion-guide.md](references/conversion-guide.md)
- [references/upgrade-policy.md](references/upgrade-policy.md)
- [scripts/common.ts](scripts/common.ts)
- [scripts/build-recipe.ts](scripts/build-recipe.ts)
- [scripts/validate-template.ts](scripts/validate-template.ts)
- [scripts/safety-sweep.ts](scripts/safety-sweep.ts)
- [assets/template/CHANGELOG.md](assets/template/CHANGELOG.md)
- [assets/template/README.md](assets/template/README.md)
- [assets/template/persona.md](assets/template/persona.md)
- [assets/template/scope.md](assets/template/scope.md)
- [assets/template/tools.md](assets/template/tools.md)
- [assets/template/routines.md](assets/template/routines.md)
- [assets/template/prompts.md](assets/template/prompts.md)
- [assets/template/checks.md](assets/template/checks.md)
- [assets/template/grok-bot.md](assets/template/grok-bot.md)
- [assets/template/other-platforms.md](assets/template/other-platforms.md)
- [assets/template/template.json](assets/template/template.json)
- [assets/template/fixtures/README.md](assets/template/fixtures/README.md)
- [assets/template/skills/README.md](assets/template/skills/README.md)
- [assets/template/skills/getting-started/SKILL.md](assets/template/skills/getting-started/SKILL.md)
- [examples/request-triage-assistant/CHANGELOG.md](examples/request-triage-assistant/CHANGELOG.md)
- [examples/request-triage-assistant/README.md](examples/request-triage-assistant/README.md)
- [examples/request-triage-assistant/persona.md](examples/request-triage-assistant/persona.md)
- [examples/request-triage-assistant/scope.md](examples/request-triage-assistant/scope.md)
- [examples/request-triage-assistant/tools.md](examples/request-triage-assistant/tools.md)
- [examples/request-triage-assistant/routines.md](examples/request-triage-assistant/routines.md)
- [examples/request-triage-assistant/prompts.md](examples/request-triage-assistant/prompts.md)
- [examples/request-triage-assistant/checks.md](examples/request-triage-assistant/checks.md)
- [examples/request-triage-assistant/grok-bot.md](examples/request-triage-assistant/grok-bot.md)
- [examples/request-triage-assistant/other-platforms.md](examples/request-triage-assistant/other-platforms.md)
- [examples/request-triage-assistant/template.json](examples/request-triage-assistant/template.json)
- [examples/request-triage-assistant/recipe.json](examples/request-triage-assistant/recipe.json)
- [examples/request-triage-assistant/fixtures/approved-faq.md](examples/request-triage-assistant/fixtures/approved-faq.md)
- [examples/request-triage-assistant/skills/README.md](examples/request-triage-assistant/skills/README.md)
- [examples/request-triage-assistant/skills/getting-started/SKILL.md](examples/request-triage-assistant/skills/getting-started/SKILL.md)
- [examples/request-triage-assistant/skills/triage-request/SKILL.md](examples/request-triage-assistant/skills/triage-request/SKILL.md)

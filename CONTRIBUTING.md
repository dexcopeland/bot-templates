# Contributing

Add a skill under `skills/`, add a template under `templates/<domain>/<template-id>/`, list both in `catalog.json`, and sync the skill copies into the template. Tooling is TypeScript. Use Node 22.

The sample template and sample checklist skill are marked EXAMPLE. New work uses `"example": false` and a domain other than `example`.

The authoring standard is `skills/agent-template-standard/`. Read its SKILL.md before adding a template. The blank folder is `skills/agent-template-standard/assets/template/`. `skeletons/template/` is a synced copy of that scaffold. Edit the scaffold, then run `npm run sync-plugin`.

## Why templates are grouped by domain

People ask for a domain first: a GRC bot, a writing bot, a career bot. The path `templates/<domain>/<template-id>/` matches that, and it matches the catalog fields `domain` and `path`.

A template has one folder. `domain` is that folder name and the first item in `domains`. Extra items in `domains` are tags for search, such as a GRC template that also drafts prose: `"domain": "grc", "domains": ["grc", "writing"]`.

Suggested domains:

- `grc` for governance, risk, and compliance
- `productivity`
- `writing`
- `career`

Add a domain by creating `templates/<domain>/<template-id>/` for the first template in it. Reserve `example` for labeled samples.

Skills stay in a flat `skills/<skill-id>/` directory. They are cross-domain, and that directory is the unit to move if skills later become a plugin marketplace.

## Skill copies

A skill can appear in more than one place.

- Canonical copy: `skills/<skill-id>/`. Edit this one.
- Vendored copy: `templates/<domain>/<template-id>/skills/<skill-id>/`. This is what a user or agent installs. The template folder has to stand alone, so it carries the files.
- Local skill: a folder under the template `skills/` directory that is listed in `template.json` and is not a catalog skill. `getting-started` is the usual local skill, because its questions are specific to that bot. Sync does not overwrite it.
- Plugin copy: `plugins/agent-template-kit/skills/agent-template-standard/` is a byte copy of the canonical skill. `npm run sync-plugin` refreshes it.

`npm run sync-skills` copies each canonical skill into every template that lists it in `catalog.json`, and deletes vendored skill folders the template no longer lists. It leaves `templates/.../skills/README.md` and local skills in place.

`npm run sync-skills -- --check` reports drift and does not write. `npm run validate` includes that drift check, the plugin drift check, the catalog and file checks, and the template standard (recipe drift included).

If you change a vendored copy, copy that change up to `skills/<skill-id>/` if you meant to keep it, then run the sync script. The next validation fails while the copies differ.

Templates do not read `skills/` at the repo root when someone installs them. After a sync, the nested copy matches.

## Add a skill

1. Copy `skeletons/skill/` to `skills/<skill-id>/`.
2. Replace every placeholder.
3. `SKILL.md` starts with YAML frontmatter. Required keys are `name` and `description`, each on one line. `name` equals the folder name and uses lowercase letters, numbers, and hyphens.
4. Put helper files inside the skill folder. Link each one from `SKILL.md` with a relative path, for example a markdown link to `references/notes.md`. Do not reference a parent directory from inside the skill folder. Every file in the skill folder must be linked from `SKILL.md`.
5. Add an object to `skills` in `catalog.json`. `path` must be `skills/<skill-id>`. `description` is one line, up to 200 characters. The frontmatter `description` can be longer (up to 1024 characters) and should say when to use the skill.
6. Run `npm run validate`.

Set `"example": true` only for a sample, and include `example` in `domains`. The `SKILL.md` body must contain the token `EXAMPLE`.

## Add a template

1. Copy `skeletons/template/` to `templates/<domain>/<template-id>/`.
2. Replace every placeholder in the markdown files and in `template.json`.
3. Set `skills` to the canonical ids that already exist under `skills/`, plus local skills such as `getting-started`. In `catalog.json`, list only the canonical ids, in the same order they appear among the canonical ids in `template.json`.
4. Write the platform-neutral files without host product names. The validator rejects these names in `persona.md`, `scope.md`, `tools.md`, `routines.md`, and `prompts.md`: Grok, Claude, ChatGPT, OpenAI, Cursor, and GPT. The template standard also rejects them in `checks.md`. Put host steps in `grok-bot.md` and `other-platforms.md`.
5. In `scope.md`, use the headings In scope, Out of scope, and Hard rules. Number at least four hard rules. Each rule should be testable.
6. In `checks.md`, add at least one case of each type: covered, gap, trap, injection, approval, and stop. Each case has Type, Prompt, and Expect.
7. In `routines.md`, use labeled blocks with Slug, Schedule, Job, and Nothing to report. The last line is the one-line reply when the run finds nothing to change. Omit the blocks when there is no schedule.
8. In `tools.md`, name capabilities (calendar read access, an editable notes document). Name the product in the host setup files.
9. Set `version` (MAJOR.MINOR.PATCH), `status` (`draft`, `stable`, or `deprecated`), `license`, and `credits` in `template.json`. Add a matching heading to `CHANGELOG.md`.
10. Add an object to `templates` in `catalog.json`. `path` must be `templates/<domain>/<template-id>`. `domain` must match the folder and `domains[0]`. `id`, `name`, `description`, `domain`, `domains`, and `example` must match `template.json`.
11. The template `README.md` must mention `persona.md`, `scope.md`, `tools.md`, `routines.md`, `prompts.md`, `grok-bot.md`, `other-platforms.md`, `skills/`, and `recipe.json`. Include the fallback prompt that points at the raw `recipe.json` URL.
12. Run:

```bash
npm run sync-skills
npm run build-recipe -- templates/<domain>/<template-id> --write
npm run validate
```

Set `"example": true` only for a sample in the `example` domain. The template `README.md` must contain the token `EXAMPLE`.

Bump `version` and the changelog whenever a published template changes. Regenerating `recipe.json` is part of that change. A hard-rule change is at least a minor bump. Removing or loosening a rule is a major bump. Details are in `skills/agent-template-standard/references/upgrade-policy.md`.

## Catalog

`catalog.json` is the machine-readable index. `catalog.schema.json` documents it. `npm run validate` enforces the same required fields.

Catalog skill fields: `id`, `name`, `description`, `domains`, `path`, `example`.

Catalog template fields: `id`, `name`, `description`, `domain`, `domains`, `path`, `skills`, `example`.

`template.json` repeats those identity fields (except `path`) and adds `version`, `status`, `license`, `credits`, and `avatar`. The canonical skill ids inside `template.json` `skills` must match the catalog `skills` list in the same order. Extra ids are local skills.

`version` in `catalog.json` is `1`. That number is the catalog shape, not a template's semver.

## Template files

| File | Role |
| --- | --- |
| `template.json` | Id, name, description, domain, domains, skills, example flag, version, status, license, credits, avatar |
| `README.md` | What the bot does, where to install it, and the recipe.json fallback prompt |
| `persona.md` | Platform-neutral system instructions |
| `scope.md` | In scope, out of scope, numbered hard rules |
| `tools.md` | Tools and connectors as generic capabilities |
| `routines.md` | Schedules with a one-line empty-run reply |
| `prompts.md` | Example requests |
| `checks.md` | Trial cases for the hard rules |
| `grok-bot.md` | Grok Bot field mapping |
| `other-platforms.md` | Mapping for Claude, ChatGPT, Cursor, Claude Code, and other hosts |
| `recipe.json` | Generated profile, memory, skills, and routines. Do not hand-edit |
| `CHANGELOG.md` | One entry per version |
| `skills/README.md` | Note that nested canonical skills are vendored copies |
| `skills/<skill-id>/` | Canonical copies, plus local skills such as getting-started |
| `fixtures/` | Optional fictional sample data |

## Checks

```bash
npm test
npm run safety-sweep
npm run check
npm run validate
```

`npm test` covers the catalog fixture checks, recipe generation, the template validator, the safety sweep, and this repository. `npm run check` typechecks and confirms skill copies, the plugin copy, and the template skeleton are in sync. `npm run validate` fails when a catalog template or the worked example drifts from its `recipe.json`.

Do not commit secrets, tokens, private workspace links, or real channel ids. The safety sweep fails the build when it finds them.

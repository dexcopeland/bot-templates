# Bot templates

Domain-specific bot templates and skills shared by Dex Copeland for personal projects and GRC (governance, risk, and compliance) work.

Each template is a package for Grok Bot, the desktop assistant where a bot has a name, persona instructions, skills, and optional routines and connectors. The same package is a persona and skill bundle for other agent hosts.

This repository includes one sample template and two skills so the layout is visible. The sample template and the sample checklist skill are marked EXAMPLE. They show the format. The agent template standard is the authoring skill, and it is not a sample bot.

## Install a template in Grok Bot

1. Choose a template in [catalog.json](catalog.json). Note its `path`.
2. Open that folder. It holds the persona, the skills, the trial checks, and the setup notes.
3. Follow `grok-bot.md` in that folder.

If a share link is missing, each template README has a fallback prompt. Paste it into the main assistant so it can build a bot from that folder's `recipe.json`. `recipe.json` is generated from the markdown. The schema is [skills/agent-template-standard/recipe.schema.json](skills/agent-template-standard/recipe.schema.json). This repository has not verified that Grok Bot's importer accepts that file. When it does not, build the bot from the markdown.

The sample is [templates/example/example-assistant](templates/example/example-assistant/README.md).

## Install a template on another host

Follow `other-platforms.md` in the template folder. Persona, scope, tools, routines, prompts, checks, and skills are written so a host can use them from the template folder alone.

## Repository layout

Templates are grouped by domain:

```text
templates/<domain>/<template-id>/
```

That folder is the whole bot. The skills it uses are copied into `templates/<domain>/<template-id>/skills/`. Copy the folder and you have the package. A template may also keep a local skill, such as `getting-started`, whose text is specific to that bot. Sync does not overwrite local skills.

`skills/<skill-id>/` at the repository root is the canonical copy of each shared skill. Authors edit that copy. `npm run sync-skills` refreshes the copies inside templates. Root `skills/` is also the tree to lift out later if these skills move to a plugin marketplace. Installing a template uses the nested copy.

`plugins/agent-template-kit/` is a Cursor plugin. Its copy of `agent-template-standard` is generated from the canonical skill. `npm run sync-plugin` refreshes that copy and the blank template under `skeletons/template/`.

`catalog.json` lists every template and skill with an id, a one-line description, domain tags, and the canonical skills each template uses. [catalog.schema.json](catalog.schema.json) is the shape. `npm run validate` checks it.

`skeletons/` holds a blank template and a blank skill. The blank template matches the scaffold inside the agent template standard.

Suggested domains are `grc`, `productivity`, `writing`, and `career`. The `example` domain is reserved for samples. A template lives in one domain folder. Its `domain` field matches that folder and is the first entry in `domains`. Add further tags in `domains` when a template fits more than one area.

## Template standard

Each template carries:

- numbered hard rules in `scope.md`, at least four, copied into `recipe.json` memory
- `checks.md` with covered, gap, trap, prompt-injection, approval, and stop cases
- a one-line "nothing to report" outcome on every routine
- `version`, `status`, `license`, and `credits` in `template.json`, plus `CHANGELOG.md`
- an optional `fixtures/` folder of fictional data
- a `getting-started` skill (the validator warns when it is missing)

The authoring steps live in the [agent template standard](skills/agent-template-standard/SKILL.md) skill. A filled sample of that shape is `skills/agent-template-standard/examples/request-triage-assistant/`.

## Tooling

The repository scripts are TypeScript and run on Node 22.

```bash
npm install
npm test
npm run safety-sweep
npm run check
npm run validate
```

`npm run sync-skills` copies canonical skills into templates. `npm run build-recipe -- <template-dir> --write` regenerates `recipe.json`. `npm run safety-sweep` refuses secrets, private links, and packages resolved from a registry other than the public npm registry.

GitHub Actions runs the same checks with pinned actions, read-only permissions, and `npm audit`.

Authoring steps are in [CONTRIBUTING.md](CONTRIBUTING.md). An agent installing from this repository should start at [AGENTS.md](AGENTS.md) or [llms.txt](llms.txt).

## Credits

The portable recipe, numbered hard rules, trial checks, empty-run routine line, and pre-publish sweep follow practices from Ethan Troy's public project [grok-grc-agent-starter](https://github.com/ethanolivertroy/grok-grc-agent-starter) (MIT, copyright 2026 Ethan Troy). This repository reimplements those practices in its own words. It keeps its own layout: a catalog, host-neutral files, and separate ports for Grok Bot, Claude, ChatGPT, Cursor, and Claude Code.

## License

MIT. See [LICENSE](LICENSE).

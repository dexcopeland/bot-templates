# Example Assistant

EXAMPLE. This template shows the package layout. It is a sample of the format. It is not a bot used for real work.

## What it does

Example Assistant takes one short request and answers with a three-item checklist. It follows the example-checklist skill bundled in `skills/example-checklist/`.

## Files

- `template.json` holds the id, description, domain tags, skills, version, status, license, and credits.
- `persona.md` is the system instructions.
- `scope.md` is what the bot will and will not do, including numbered hard rules.
- `tools.md` lists connector needs. This sample needs none.
- `routines.md` describes an optional weekly checklist, with a one-line reply when there is nothing to report.
- `prompts.md` has requests you can try.
- `checks.md` has the trial cases.
- `grok-bot.md` maps those files onto Grok Bot.
- `other-platforms.md` maps those files onto other agent hosts.
- `skills/` holds the skill copies for this bot.
- `recipe.json` is the generated import recipe.
- `CHANGELOG.md` is the version history.

## Install

This folder is the whole package. Use the skills in `skills/`. You can copy the folder out of the repository and still install the bot.

- Grok Bot: follow `grok-bot.md`.
- Another agent host: follow `other-platforms.md`.

## If a share link is missing

```text
Create a new Grok Bot named "Example Assistant" from the profile, standing rules in memory, skills, and routines in https://raw.githubusercontent.com/dexcopeland/bot-templates/main/templates/example/example-assistant/recipe.json. When a skill lists files, save each file at its path next to that skill before following links in the skill text.
```

The field meanings are in the recipe schema next to the agent-template-standard skill. This repository has not verified that a host import accepts recipe.json. If it does not, build the bot from the markdown in this folder.

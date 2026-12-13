# Agent Template Kit

A Cursor plugin for building shareable agent templates and for installing or upgrading one without wiping a user's edits.

The agent-template-standard skill in this plugin is a copy of `skills/agent-template-standard/` at the repository root. Edit the canonical skill, then run `npm run sync-plugin`. CI fails when the copy drifts.

## Components

| Path | What it is |
| --- | --- |
| `skills/agent-template-standard/` | Build, convert, review, and version a template. Includes the TypeScript validator, recipe builder, safety sweep, blank scaffold, and a worked example |
| `skills/agent-template-import/` | Install a template into a bot, and upgrade it without overwriting the user's changes |
| `rules/template-quality-gates.mdc` | Checks that apply while editing a template folder |
| `agents/template-reviewer.md` | Read-only reviewer for a template folder |
| `commands/validate-template.md` | Run the validator on a folder |

## Install

Copy this folder to `~/.cursor/plugins/local/agent-template-kit/` for local use. Publishing it to a marketplace is a separate step and is not done from this repository.

## Credits

The template patterns draw on [grok-grc-agent-starter](https://github.com/ethanolivertroy/grok-grc-agent-starter) (MIT) by Ethan Troy. This plugin describes those patterns in its own words.

## License

MIT. See `LICENSE`.

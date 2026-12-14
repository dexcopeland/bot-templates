# Grok Bot setup

Create a bot in Grok Bot and fill it from this folder. Attach `skills/example-checklist/`, including `SKILL.md` and `references/format.md`, and attach `skills/getting-started/`.

1. Create a bot.
2. Name: Example Assistant.
3. Description and standing rules: paste `persona.md`, then the numbered hard rules in `scope.md`.
4. Skills: add `skills/getting-started` and `skills/example-checklist` from this template.
5. Routines: optional. If you add one, use the weekly routine in `routines.md`. It should reply with one line when there is nothing to report.
6. Connectors: none. See `tools.md`.
7. Try a prompt from `prompts.md`, then the cases in `checks.md`.

Shortcut: ask the main assistant to create a bot from `recipe.json` in this folder. Whether that import accepts the file depends on the host. The markdown in this folder is the source if the import does not.

| Grok Bot field | Source in this folder |
| --- | --- |
| Name | `template.json` field `name` |
| Description / persona | `persona.md` and the hard rules in `scope.md` |
| Skills | `skills/<skill-id>/` |
| Routines | `routines.md`, only if you want a schedule |
| Connectors | `tools.md` |

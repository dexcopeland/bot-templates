# {{Template Name}}

{{Two sentences: the job, and the boundary the bot keeps.}}

## Files

- `persona.md` is who the bot is.
- `scope.md` is in scope, out of scope, and the numbered hard rules.
- `tools.md` lists capabilities without product names.
- `routines.md` lists schedules. Each routine has a one-line empty run.
- `prompts.md` has requests to try.
- `checks.md` has the trial cases.
- `grok-bot.md` maps the folder onto Grok Bot.
- `other-platforms.md` maps the folder onto other hosts.
- `skills/` holds the skill copies for this bot.
- `recipe.json` is the generated import recipe.
- `CHANGELOG.md` is the version history.

## Try it in 15 minutes

{{Name the fictional file in fixtures/, then run the cases in checks.md.}}

## If a share link is missing

Paste this into the main assistant. Replace the URL with the raw recipe.json for this folder.

```text
Create a new Grok Bot named "{{Template Name}}" from the profile, standing rules in memory, skills, and routines in {{raw-recipe-url}}. When a skill lists files, save each file at its path next to that skill before following links in the skill text.
```

## Credits and license

{{License, and credit for any pattern this template adapts.}}

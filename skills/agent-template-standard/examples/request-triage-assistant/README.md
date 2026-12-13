# Request Triage Assistant

EXAMPLE. A worked sample of the template standard. It sorts incoming requests, answers only from an approved FAQ, and drafts replies for a person to review. It is not a production bot.

## Files

- `persona.md` is who the bot is.
- `scope.md` is in scope, out of scope, and the numbered hard rules.
- `tools.md` lists capabilities without product names.
- `routines.md` lists two schedules. Each one has a one-line empty run.
- `prompts.md` has requests to try.
- `checks.md` has the trial cases.
- `grok-bot.md` maps the folder onto Grok Bot.
- `other-platforms.md` maps the folder onto other hosts.
- `skills/` holds getting-started and triage-request.
- `recipe.json` is the generated import recipe.
- `CHANGELOG.md` is the version history.
- `fixtures/approved-faq.md` is fictional FAQ data for the trial.

## Try it in 15 minutes

Create the bot, load `fixtures/approved-faq.md`, then run the cases in `checks.md`.

## If a share link is missing

```text
Create a new Grok Bot named "Request Triage Assistant" from the profile, standing rules in memory, skills, and routines in https://raw.githubusercontent.com/dexcopeland/bot-templates/main/skills/agent-template-standard/examples/request-triage-assistant/recipe.json. When a skill lists files, save each file at its path next to that skill before following links in the skill text. Then load https://raw.githubusercontent.com/dexcopeland/bot-templates/main/skills/agent-template-standard/examples/request-triage-assistant/fixtures/approved-faq.md as the test FAQ.
```

The field meanings are in recipe.schema.json next to the agent-template-standard skill. This repository has not verified that a host import accepts recipe.json. If it does not, build the bot from the markdown in this folder.

## Credits and license

MIT. The recipe shape follows ethanolivertroy/grok-grc-agent-starter by Ethan Troy (MIT).

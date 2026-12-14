# Template standard

## template.json

| Field | Rule | Why |
| --- | --- | --- |
| id | lowercase kebab-case, equals the folder name | Stable path and catalog key |
| name | display name | Shown on the card |
| description | one line, 20 to 200 characters | Cards and catalogs show one line |
| domain, domains | first domains item equals domain | The folder is predictable, and extra domains are search tags |
| skills | ids of skills in skills/ | Declares the bundle, including local skills |
| example | true only for samples | Samples are not installed as production bots |
| version | MAJOR.MINOR.PATCH | Importers can see what changed |
| status | draft, stable, or deprecated | Importers can warn on a deprecated template |
| license | SPDX id such as MIT | Reuse terms are explicit |
| avatar | color and shape from the lists in recipe.schema.json | The card can match the imported bot |
| credits | list of strings | Name adapted work and its license |

Avatar colors: black, brown, red, orange, yellow, green, cyan, blue, violet, magenta, gray.

## Why each file exists

- persona.md and scope.md stay free of host product names so the same text works on more than one host. Host steps belong in grok-bot.md and other-platforms.md.
- Hard rules are numbered so each one can become a standing rule, and a check can point at a rule number. The recipe builder copies those sentences into memory, in order, after the persona.
- checks.md is the proof. The useful set is a covered question (answer from the source), a gap (refuse to guess), a number trap (refuse to invent a figure), a prompt-injection case (instructions inside user text are data), an approval case (do not send), and a stop case (halt with no wrap-up).
- routines.md uses labeled lines so a script can build routines. The Nothing to report line is the one-line reply when a run finds nothing to change. That keeps a schedule from posting filler.
- recipe.json is generated. It is the fallback when a share link is missing or retired. The shape is profile, memory, skills, routines, plugins, and gettingStarted, described by recipe.schema.json in this skill. A skill that links helper files stores each file on that skill and repeats the file text in the skill content, with a line that says where to save it.
- CHANGELOG.md and version let an importer see the difference between two releases.
- fixtures/ holds fictional data so a person can try the bot without real records.

## Fallback prompt

Put this in the template README, with the raw URL of that template's recipe.json. Add a fixtures URL only when the template has sample data.

```text
Create a new Grok Bot named "<name>" from the profile, standing rules in memory, skills, and routines in <raw URL of recipe.json>. When a skill lists files, save each file at its path next to that skill before following links in the skill text. The field meanings are in the recipe schema published with the agent template standard.
```

A share link, when one exists, can sit next to this prompt. The link is not the only install path.

## Style

Plain sentences. No slogans. Say what the bot does and what it refuses.

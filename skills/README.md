# Skills

Each folder here is one skill in the [Agent Skills](https://agentskills.io/specification) format: `SKILL.md` with `name` and `description` frontmatter, plus helper files next to it.

This directory is the canonical copy. Authors edit skills here, then run `npm run sync-skills` so every template that lists the skill gets the same files under `templates/<domain>/<template-id>/skills/<skill-id>/`.

Install a bot from the template folder. That folder already contains the skill copies it needs. A template may also keep a local skill, such as `getting-started`, that is not copied from this directory.

This tree is self-contained. A skill folder does not reference files outside itself, so `skills/` can move later into a plugin marketplace repo without rewriting skill text.

`agent-template-standard` is the authoring skill for this repository. Its plugin copy is refreshed with `npm run sync-plugin`.

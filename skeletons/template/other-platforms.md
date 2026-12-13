# Other platforms

Use this folder on any host that accepts a system prompt plus skill or knowledge files.

## Shared mapping

- System prompt: persona.md, then the hard rules in scope.md.
- Skill or knowledge files: each skills/<skill-id>/ folder, starting at SKILL.md and the relative files it links.
- Tools: tools.md.
- Schedule: routines.md, when the host has schedules.
- Trial: checks.md, then prompts.md.

## Claude Projects

Put persona.md and scope.md in the project instructions. Add each skill folder to project knowledge.

## ChatGPT custom GPTs

Put persona.md and scope.md in the instructions. Upload each skill's SKILL.md and its linked helper files as knowledge.

## Cursor

Put persona.md and scope.md in a project rule. Copy each skills/<skill-id>/ folder into the project skill directory Cursor already uses.

## Claude Code

Put persona.md and scope.md in CLAUDE.md. Copy each skills/<skill-id>/ folder to the project skill directory, usually .claude/skills/<skill-id>/. If current docs name a different folder, use that folder.

## Generic system-prompt agents

Send persona.md and scope.md as the system message. Include the skill files in the same context, or load each skill folder as that host's skill bundle.

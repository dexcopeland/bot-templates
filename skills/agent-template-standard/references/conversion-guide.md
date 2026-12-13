# Convert an existing bot into a template

## Read, in this order

1. Standing rules and profile memories.
2. Skills, meaning the job text rather than a file path.
3. Routines, meaning the job text.
4. Installed plugins and connectors.

Skip episode notes and one-off logs. They are history, not the workflow.

## Map each piece

| Source | Goes to |
| --- | --- |
| Bot name and description | template.json |
| Voice and role | persona.md, kept short |
| Always and never rules | scope.md hard rules, one rule each |
| What it handles and refuses | scope.md in scope and out of scope |
| Skills | skills/<id>/SKILL.md |
| Routines | routines.md labeled blocks, including Nothing to report |
| Plugins and connectors | tools.md as capabilities. Product names go in grok-bot.md only |
| Setup the owner did by hand | getting-started questions |

## Generalize

- Replace people with job roles. Replace channels, inboxes, repositories, and clients with phrases such as "the team channel" or "the shared inbox".
- Remove secrets, ids, private links, and anything that identifies a real account.
- Keep a convention that sits next to a private detail. Remove the private part.
- If the private part is the whole item, drop the item.
- Do not bundle a custom connector. Name the capability in tools.md.

## Then

Write a check for each hard rule, run the validator, and report what was left out and why.

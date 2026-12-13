---
name: agent-template-import
description: Use when a user asks to import, install, update, or check the version of an agent template.
---

# Import and upgrade a template

## Install

1. Find the template. Read the catalog index when one exists, or open the folder the user named.
2. Read template.json, README.md, persona.md, scope.md, tools.md, routines.md, and checks.md. Read each skill under skills/ and every file it links.
3. Show what will be created: name, hard rules in plain words, skills, routines, and the tools it needs. Wait for a yes.
4. Prefer recipe.json when it exists and matches the folder. Otherwise build the bot from the markdown, using grok-bot.md or other-platforms.md for the host.
5. Save one install record: template id, version, and source URL.
6. Run getting-started with the new owner.
7. Run the cases in checks.md and report the results.

## Upgrade

Use the upgrade policy in the agent-template-standard skill (references/upgrade-policy.md). Template-owned items update when the user has not edited them. Items the user edited stay, with the template change shown beside them. Hard-rule changes need a yes. Do not delete anything the user added.

## Limits

- Do not run a template's routines until the user says to enable them.
- Do not connect accounts on the user's behalf.
- If status is deprecated, say so before installing.

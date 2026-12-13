---
name: validate-template
description: Validate an agent template folder and report errors and warnings.
---

Run `npm run validate-template -- <template-dir>` from the bot-templates checkout and summarize errors and warnings. If recipe.json is missing or out of date, regenerate it with `npm run build-recipe -- <template-dir> --write` only when the user asked for a write. The scripts live in skills/agent-template-standard/scripts/ and are TypeScript.

# Grok Bot setup

1. Create a bot named Request Triage Assistant.
2. Paste persona.md, then the numbered hard rules from scope.md, as standing rules.
3. Add each folder under skills/ as a skill. Skip skills/README.md.
4. Add a routine from routines.md only when you want that schedule.
5. Connect the capabilities in tools.md.
6. Load fixtures/approved-faq.md and run the cases in checks.md.

Shortcut: ask the main assistant to create a bot from recipe.json in this folder. Whether that import accepts the file depends on the host. The markdown in this folder is the source if the import does not.

| Field | Source |
| --- | --- |
| Name | template.json name |
| Description | template.json description |
| Standing rules | persona.md and the hard rules in scope.md |
| Skills | skills/<skill-id>/ |
| Routines | routines.md |

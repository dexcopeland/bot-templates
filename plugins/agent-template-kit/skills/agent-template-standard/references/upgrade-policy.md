# Versioning and upgrades

Use this when a bot installs templates and later updates them for a person.

## Release rules

- Every change bumps version in template.json and adds a level-2 heading for that version in CHANGELOG.md.
- Label each changelog line: rule change, skill change, routine change, tool change, or fix.
- Patch: wording fixes that do not change behavior. Minor: a new skill, routine, or check, or a tighter rule. Major: a removed or loosened hard rule, a removed skill, or a changed id.
- Regenerate recipe.json on every release.

## Install record

When a template is installed, save one memory: template id, version, and source URL. Without that record, an upgrade has nothing safe to compare.

## What the template owns, and what the user owns

- Template-owned: the persona, the hard rules, the skills, the routines, and the checks that shipped with that version.
- User-owned: anything the user added or edited after install, including extra memories, extra skills, changed routine times, and connected accounts.

## Upgrade steps

1. Read the install record and the changelog entries between the installed version and the new one.
2. Compare each template-owned item with the bot's current copy.
3. If the user has not edited the item, update it.
4. If the user has edited the item, keep the user's copy and show the template change beside it.
5. Offer new items with the changelog line.
6. Hard-rule changes need an explicit yes, even when the user never edited that rule.
7. Do not delete an item the user added.
8. Run checks.md after the upgrade and report any case that fails.
9. Update the install record to the new version.

## Other hosts

The markdown in the template folder is the source. Other hosts are mapped from it through other-platforms.md. A port uses the same version number, so one changelog covers every host.

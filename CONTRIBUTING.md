# Contributing

Every addition must do a job better than what already exists. Improve or replace overlapping content before adding another entry. Read the relevant consumers; preserve compatibility and attribution.

## Prompts and recipes

Edit `library/library.json` (including its category and recipe references). Keep existing IDs stable: URLs, stars, recipes and router references depend on them. When an entry is removed, record its ID, old slug and successor in `removed` and never reuse the ID. Supply the text people copy, why it exists, expected evidence or output, actual scope and stop conditions. Do not invent usage or testing history.

Rebuild affected public exports and shipped references:

```sh
node library/build.mjs --all
node library/check.mjs
```

The first command stages and rebuilds all shipped outputs; the second checks reproducibility without rewriting tracked files. Keen job/menu changes also feed the library. Historical editorial observations are linked from [the editorial standard](library/EDITORIAL.md), not required metadata.

## Skills and plugins

- Put a skill in `plugin/skills/<name>/SKILL.md` with matching frontmatter name and `agents/openai.yaml`. Every command is typed only: set `disable-model-invocation: true` and `allow_implicit_invocation: false`. Keep each skill folder self-contained (its own references, scripts and tests), so it works when copied on its own. Before adding a command, check whether it is a job of one that exists. Keep plugin README prose at 40+ words for the catalog validator.
- The site lists skills in the groups set in `site/scripts/catalog.mjs`, which also holds the redirects for removed pages; add a new skill there. Preserve the command and install contracts.
- AtlasSkills ships only original skills, written from the job and from primary sources. Do not add another author's skill, and do not make a skill or library entry call or recommend an outside plugin. Credit what shaped a skill in CREDITS.md; its table formats are parsed by the site.
- Changing shipped plugin files requires bumping the version in the three plugin manifests, the Claude and Cursor marketplaces and library badges where applicable, then rebuilding library outputs. A removed public command is a breaking change.
- AtlasScope (`atlasscope/`) is separate from the `atlasskills` plugin and the only plugin allowed hooks and a skill that loads on its own. Its version lives in `atlasscope/package.json`, `atlasscope/.claude-plugin/plugin.json` and its Claude Code catalog entry; bump all three when shipped AtlasScope files change. Run `node --test "atlasscope/tests/*.test.mjs"`.
- Address the person running the skill as "the user". Public content must be portable and free of personal setup or secret information.

## Verify the outcome

```sh
node scripts/check-public.mjs
node scripts/check-catalog.mjs
node library/check.mjs
node tests/routing/check.mjs
```

Run these only for relevant changes; [CI](.github/workflows/ci.yml) selects checks by path. For changed runnable skill code, run the affected skill's tests; browser-dependent tests require a browser as described in the workflow or kit README. For site work see [site/README.md](site/README.md).

Do not repeat a full production build or browser suite for a wording-only change when CI already covers the real risk. Reserve expensive comparison runs for decisions they can change. Submit one coherent pull request, explaining what changed, what was actually verified and what remains uncertain.

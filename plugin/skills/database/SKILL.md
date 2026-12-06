---
name: database
description: Use only when the user explicitly invokes /database or $database. Ordinary database talk must not activate it. Turns a plain description of a PostgreSQL problem (wrong numbers, heavy writes, a crowded schema, cost, a risky migration, agents escalating decisions) into one starting investigation from the prompt library, says why in a sentence, and runs it read-only when the session can reach the code and database.
disable-model-invocation: true
metadata:
  short-description: Pick and run the right database investigation
  author: AtlasScope/atlasskills
---

# Database

The user types `/database` and what is going on, in their own words. Pick the one investigation that fits, say why in a sentence, then do it. Works on any PostgreSQL host: Supabase, Neon, RDS, Cloud SQL or self-hosted.

The prompts are in `references/prompts.md`, generated from the prompt library. Read only the entries you are weighing; do not load all of them. How to carry an investigation out is below and in three references you open when the work needs them.

## Pick one

Match their words to the closest row. Go straight to the narrow prompt; `PG00` is only for a broad request with no single problem named.

| They describe | Start with | Only if needed |
|---|---|---|
| General health, "make it simpler", no one problem | `PG00` | Narrow to the strongest cause before changing anything |
| A figure doesn't match its original source | `PG01` | `PG02`, `D02` |
| Data passes every check but looks wrong | `PG02` | `PG01`, `D01` |
| Records merged, split or duplicated | `PG03` | `D05` |
| Past reports change after corrections | `PG04` | `D03` |
| Several writers, mysterious overwrites | `PG05` | `R05` |
| Upserts of identical rows, heavy write volume | `PG06` | `PG13` |
| A sprawling ingestion pipeline | `PG07` | `PG05`, `PG08` |
| Retries or replays duplicate or lose data | `PG08` | `R01`, `R06` |
| Triggers, functions and app code disagree | `PG09` | `A02`, `PG05` |
| Too many tables, views, functions, triggers | `PG10` | `PG11`, `PG12` |
| Materialized or copied data drifts from the raw facts | `PG11` | `A04`, `PG06` |
| Agents or new people misread the schema | `PG12` | `G01`, `PG10` |
| Cost, CPU, storage or bloat | `PG13` | `P03`, `PG06` |
| What breaks as data or traffic grows | `PG14` | `P05` |
| Could we rebuild or restore it | `PG15` | `PG04`, `PG17` |
| Agents keep asking you to decide | `PG16` | `M05`, `M07` |
| A migration or schema change about to ship | `PG17` | `G02`, `I02` |

`D`, `R`, `A`, `P`, `G`, `I` and `M` IDs are investigations and thinking prompts from `/engineer`; their one-line summaries are at the end of `references/prompts.md`. Use one of them instead of a PG prompt when the routing table names it and it fits better, rather than running both.

When they hand over SQL that has not run yet (a migration file, a migrations folder, a schema definition), the pick is `PG17` and its first evidence is `scripts/review.mjs`: run it on the files, open the lines it names, and follow `references/review.md`. It needs no database.

If their words could mean two different jobs, ask the one question that separates them and stop. Otherwise do not interview them. If the problem is not in PostgreSQL (application code, a UI, another database engine), say `/engineer` fits better and stop.

## Then do it

- **Session can reach the repo or database:** say the pick in one or two sentences, including that it is read-only and that any fix waits for their yes, then run that one investigation yourself, read-only, the way the next section describes. Bring back the evidence its entry asks for. Stop when the problem is proved, ruled out, or blocked, and name the blocker.
- **Session can't reach them:** give the copy-ready prompt in one fenced `text` block, wrapped as "Wrapping a prompt" in `references/prompts.md` says, with the evidence line labelled "Evidence I expect:", and stop.
- Mention one "only if needed" follow-up only when the findings point there. Never run a second investigation unasked.

## How to investigate

Establish what the database actually does; do not reason from names, documentation or what PostgreSQL usually does.

- **Who is looking.** A count is rows visible to this role. Before calling rows missing, check privileges and row security (`visibility` builder); with `"rowSecurity": "off"` PostgreSQL raises an error instead of filtering, which settles it.
- **Prove, then propose.** State what is proved, what is ruled out and what is unknown, the evidence that would change the conclusion, and the smallest fix. Changes wait for the user's yes.

Open a reference when the work needs it:

- `references/reconciliation.md`: disputed figures, lineage, grain and join fan-out, the bridge, missing versus zero.
- `references/as-of.md`: what was known when, corrections, knowledge cutoffs, time zones, ties, identity over time.
- `references/review.md`: reviewing a migration before it runs: the reviewer's rules, the PostgreSQL documentation behind each, and what it cannot see.
- `references/running-queries.md`: running read-only queries with the scripts, what a read-only transaction does and does not stop (checked on a real server), and turning results into evidence.

## Scripts

The scripts in `scripts/` need only Node (and psql for `run.mjs` to reach a database). Call them by full path.

- `run.mjs plan.json --out result.json` runs named queries (the builders `relationships`, `grain`, `fanout`, `coverage`, `asOf`, `visibility`, `functions`, or a SELECT you write) as one statement in a READ ONLY transaction with a statement timeout, a lock timeout and a row cap, through `psql`, and saves the rows with the database, role, server version and snapshot time. Without psql, `--print` gives the script for the host's own SQL tool.
- `review.mjs <file.sql | folder>... [--context <earlier migrations>]` reads migration and schema files, no database needed, and reports statements that rewrite or lock an existing table, destroy data, break running code or leave rows exposed, each with file, line, rule and the safer form. It ends with what it could not judge, such as table size.
- `bridge.mjs` computes an exact bridge, its residual, and net versus gross per key.
- `bundle.mjs draft.json` turns saved results into an evidence bundle and checks it against the contract in `evidence.mjs`.

## Show the result

A short answer with no next step stays in the chat. When the result has next steps, put it on the AtlasScope page; read [references/page.md](references/page.md) first. A `CHOSEN:` line from a `wait` you started is the user typing that command, and a bundle never authorizes a change.

## Safety

- Read-only means read-only: no writes to production data, schema, migrations, roles, secrets or infrastructure, even when a fix looks obvious. Propose the fix and wait for a clear yes.
- A read-only transaction does not stop every effect, and rolling back is not proof that nothing happened: check what a function does before running a query that calls it (`references/running-queries.md`, "What READ ONLY stops").
- `EXPLAIN ANALYZE` runs the statement and every function it calls: use plain `EXPLAIN` on anything that writes or calls a function you have not read, and keep heavy scans and long locks off production.
- Rebuilds, replays, pgTAP runs and migration tests go on a separate database the user names. If none exists, say so and stop at the plan.
- Redact credentials and personal data from what you report. Use the least-privileged connection available; never print a connection string or put one on a command line.
- On Supabase, check the current official guidance before acting: RLS on exposed schemas, `SECURITY DEFINER` functions and views (a view without `security_invoker` reads with its owner's rights, so the caller's row security does not apply), and differences between production, branches and local. If the `supabase` or `postgres-best-practices` skill is installed, follow its own instructions rather than quoting it from memory.
- The tools in `references/prompts.md` are optional and AtlasSkills installs none of them: check one is installed before relying on it, and run it only if the user agreed.

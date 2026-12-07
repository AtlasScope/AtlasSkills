# Stored data: the caller that cannot be updated

Data written yesterday is a caller of today's code, and it cannot be recompiled. During a deploy, old and new code run side by side against the same store; after a rollback, old code reads what new code wrote. So every step must be compatible in both directions: new code reads old data, and old code reads new data. This lens keeps code refactors from leaking into stored shapes, and, when the stored shape itself must change, sequences the change so that every step can ship and be undone alone.

## Look for

Everything that outlives a process: database tables, columns, indexes and constraints; ORM models; documents; serialized objects; cache keys and values; messages in queues and logs; files; client-side storage; cookies and tokens; search indexes; analytics events; backups that may be restored years later.

## Moves, and what shows each is safe

- **Freeze the stored shape and refactor behind a mapping.** Separate the persistence model from the model the code reasons with, and translate at the boundary. Proof: a corpus of real stored samples (scrubbed, with the user's go), read by the new code and written back. For formats with a canonical encoding the output is byte-identical; otherwise it is equal after parsing. Include the oldest shapes still in the store.
- **Expand and contract** when the stored shape must change:
  1. add the new column or field, nullable, unused;
  2. write both old and new;
  3. backfill in batches, idempotent and resumable;
  4. verify by counts, checksums and shadow reads that compare old against new;
  5. switch reads to the new;
  6. stop writing the old;
  7. drop the old, later and separately, with the user's go.
  A rename is add, copy, switch, drop. It is never an in-place rename while code is live.
- **Version what cannot be migrated.** Put a version in the cache key or the message envelope so old and new values never meet, or make readers tolerant of both shapes until the old ones have expired or drained.
- **Check invariants with queries**, before and after: row counts, sums of money columns, nulls per column, uniqueness, orphans across foreign keys.

Anything that alters a stored shape, backfills production or destroys data needs the user. Rehearse a migration against a copy with production-like volume, never against production.

## Where behavior changes unnoticed

- **Names inside the bytes.** Pickle, Java serialization, .NET binary formatters, `NSCoding`, Ruby `Marshal` and PHP `serialize` embed class, module and field names. Moving or renaming a class makes old data unreadable. So do polymorphic type columns and discriminators that store a class name.
- **ORM conventions.** A renamed field renames the column unless mapped; table names derive from class names; a restructured association changes lazy loading, the number of queries, cascades and the transaction a write joins.
- **Enums.** Stored by ordinal, reordering corrupts; stored by name, renaming does.
- **Queries rewritten "equivalently".** `NOT IN` against a set containing `NULL`; three-valued logic in a moved predicate; a join that multiplies rows where a subquery did not; `DISTINCT` and `GROUP BY` hiding it; rows returned in an order nobody requested; `LIMIT` without `ORDER BY`; collation and case sensitivity; integer division; time zone of `now()`; behavior under a different isolation level.
- **Hashes used as addresses.** A changed `hashCode`, key format or normalization moves records to another shard, partition or cache slot, and breaks deduplication.
- **Precision and encoding.** Float against decimal, scale of a decimal, integer width, Unicode normalization, trimming, case folding, and truncation at column width.
- **Schema operations that lock.** Adding a non-null column with a default, building an index without the online option, validating a constraint, or rewriting a table can block writes for the length of the operation. Long transactions and replication lag do the rest.
- **In-flight work.** Messages and jobs enqueued by old code are consumed by new code, and during a rolling deploy the reverse.
- **Rollback.** Old code meeting a value only new code writes: a new enum member, a longer string, a field it treats as required.
- **Defaults applied at read time.** A default moved from code into the schema, or back, changes what old rows mean.

## When designs compete

Argue for designs that leave stored shapes alone, and price every other design by its migration: steps, time with both shapes live, volume to backfill, and whether each step can be reversed. A design that needs a destructive step is costed with that step and the user's decision in it. Concede when the stored shape is the cause of the cost the replay shows; then the migration is the refactor, and it is planned as one.

Sources: Ambler and Sadalage, *Refactoring Databases* (2006); Fowler and Sadalage, "Evolutionary Database Design" (2003, revised 2016); Kleppmann, *Designing Data-Intensive Applications* (2017), chapter 4, on compatibility in both directions; Sato, "Parallel Change" (2014).

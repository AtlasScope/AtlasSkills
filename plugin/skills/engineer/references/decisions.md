# Decisions and words

Use this when a design is being settled and should outlive the conversation, when two people (or two files) use one word for different things, or when the person asks to record a decision or keep a glossary. Writing is allowed only when they asked for it or the project's rules call for it; otherwise offer the text.

## Words

A codebase has a vocabulary whether or not anyone wrote it down. Bugs gather where it is loose: "account" meaning a login in one module and a billing entity in another; "active" with three definitions.

- Find the project's glossary first (`GLOSSARY.md`, `docs/glossary.md`, a section of the README or AGENTS.md). Use its words exactly, in code, tests and replies.
- When a conversation settles what a word means, or you find one word with two meanings or two words with one, propose an entry: the term, one sentence a new person could act on, what it is not, and where in the code it lives. Prefer the word the business already says aloud.
- One meaning per term within one area of the product. When two areas truly mean different things by a word, say so in both entries and translate at the boundary between them.
- Rename code to match only inside the scope they authorized; otherwise list the mismatches.

## Decisions

Record a decision when it is hard to reverse, when it was surprising, or when someone will later ask "why on earth is it like this". Not every choice: a record nobody would look up is noise.

Find the project's home for them (`docs/adr/`, `docs/decisions/`, `docs/roadmap/`) and follow its numbering and format. Where there is none, one short file per decision:

```md
# 0007 Prices are stored in minor units

Status: accepted, 2026-03-04. Replaces 0003.

## Context
What forced a choice, in the terms of the product. The constraints that mattered.

## Decision
What we will do, in one or two sentences, in the active voice.

## Why
The reasons, and the alternatives seriously considered with why each lost.

## Consequences
What gets easier, what gets harder, what we now have to keep true. What would make us revisit this.
```

Rules that keep them useful: a record is never edited to say something different; a new one replaces it and each points at the other. Write the context so it still makes sense when the people are gone. Put the trade-off in, including what was given up. Keep it under a page.

Link the record from the code it constrains with a one-line comment naming it; that comment records something the code cannot show, so it earns its place.

Sources: Nygard, "Documenting Architecture Decisions" (2011); Evans, *Domain-Driven Design* (2003), for a shared language and for meanings that hold within a boundary.

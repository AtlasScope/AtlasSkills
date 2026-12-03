# Pressure: test a plan or decision by interview

The user has a plan, a design or a decision and wants it challenged before work starts. The output is a plan with its open decisions settled in the right order, its likeliest failures named, and a short list of what was decided. The interview is the method: one question at a time, each with the answer you would give.

## Before the first question

1. Read the plan and everything it touches that you can reach: the code, the documents, recent history, the data. Write down what the plan assumes.
2. Sort every open point into one of three piles:
   - **Look up.** The repository or a public page can answer it. Answer it yourself and tell the user what you found in a line.
   - **Decide for them.** Cheap to change later and with an obvious default. Take the default and list it at the end.
   - **Ask.** Needs their goals, their limits or their knowledge of the business, and is costly to change later.
3. Order the "ask" pile. A decision goes before every decision that depends on it. Among independent ones, the hardest to undo goes first. If the first answer could cancel the plan, that question is first.

Tell the user in one line how many questions you expect, then ask the first.

## Each question

```text
<Number of total>. <The decision, as a question, in plain words.>
Why it matters: <what gets built or spent differently depending on the answer>.
I'd pick: <your answer>, because <one reason>.
The other way: <the realistic alternative and what it costs>.
```

- One question per message. Wait for the answer.
- "Yes" accepts your pick. Anything else, restate what you understood in a line before moving on.
- After each answer, re-sort. An answer often removes later questions or raises a new one. Drop the dead ones without mentioning them; add the new one in its place in the order.
- If the user says "I don't know", find out who or what would know. A person: offer the `ask` job for that one question and carry on with a stated assumption. A fact: look it up now.
- If their answer contradicts the code, a document or an earlier answer, say so plainly and ask which is right.

## Where the questions come from

Reading a plan for gaps finds the obvious ones. These three lenses find the rest. Use the ones that fit; they produce questions and risks, and are not shown to the user as exercises.

**Premortem.** Assume the plan was carried out and failed badly. Write down the reasons it failed, as many as you can, before judging any of them. Looking back from an imagined failure surfaces reasons that "what could go wrong?" does not, because the question no longer invites defending the plan. Take the three or four most plausible reasons. For each, either the plan already handles it (say how), or it becomes a question, or it becomes a named risk in the summary.

**Outside view.** Plans are forecast from the inside: this project, these steps, this team. The correction is to ask how similar efforts turned out. Name the class this plan belongs to (a payment-provider migration, a first mobile app, a pricing change). Find how long such things took, what they cost and how often they failed, from the user's own past projects first, then published figures. Compare the plan's estimate with that record. If the plan says two weeks and the last three like it took six, the question to ask is what is different this time. Say where your comparison figures came from, and say so when you have none.

**Competing explanations.** When the plan rests on a belief about why something is happening ("sign-ups fell because of the new form"), list every explanation that could also fit, including dull ones. Set the evidence against each. Evidence that fits every explanation tells you nothing; look for the evidence that only one explanation can survive. Prefer the explanation with the least evidence against it, not the one with the most in favour. Then ask what cheap observation would separate the top two, and whether the plan should wait for it.

## When to stop

Stop when the remaining questions would not change what gets built next, or when what is left is cheap to reverse. Take your picks for those and list them. Do not keep interviewing to be thorough. Eight to twelve questions is a long session; if more remain, the plan is probably two plans.

## Recording as you go (`record`)

When the user adds `record`, write two kinds of file during the interview, at the moment something is settled.

**Glossary.** A project works better when each idea has one name, used the same way in conversation, documents and code. Listen for two failures: two words for one thing ("customer", "account", "client"), and one word for two things ("order" meaning both the basket and the shipment). When you hear either, make it the next question and settle it. Then add an entry:

```markdown
## <Term>

<One or two sentences: what it is, in the words the user uses.>
Not the same as: <the neighbouring term it gets confused with, and the difference>.
In the code: <the name it has there, if it differs>.
```

Use the repository's existing glossary if there is one; otherwise start a `glossary.md` in its docs folder. If the code uses a different word for the same thing, record both and tell the user. Renaming code is a separate job they can ask for.

**Decision records.** Write one when a decision is hard to reverse, or when someone reading the code later would be surprised by it without the reasoning. One decision per file, short enough to read in a minute or two:

```markdown
# <Number>. <Decision as a short noun phrase>

Date: <YYYY-MM-DD>
Status: accepted

## Context

<The situation and the forces at work, stated as facts. What made this a decision.>

## Decision

<"We will ..." in full sentences.>

## Consequences

<What becomes easier, what becomes harder, what we are now committed to. Include the costs.>
```

- Number them in sequence and keep them in the repository's existing decisions folder, or a new `decisions` folder under its docs folder if there is none.
- A record is not edited after it is accepted. When a decision changes, write a new record and mark the old one `superseded by <number>`. The history of why is the point.
- Record the alternative the user turned down in Context or Consequences, with the reason. That is what a later reader looks for.
- Do not write a record for every answer. A reversible default does not need one.

## Summary

End with a message in this order:

1. The plan as it now stands, in two or three sentences.
2. Decisions made, one line each, the user's own in their words.
3. Defaults you took without asking, one line each, so the user can overrule any.
4. Risks that remain, each with what would show it is happening.
5. Still open, and who or what would close each.
6. With `record`: the files written.

## Sources

- Gary Klein, "Performing a Project Premortem", *Harvard Business Review*, September 2007. https://hbr.org/2007/09/performing-a-project-premortem
- Dan Lovallo and Daniel Kahneman, "Delusions of Success: How Optimism Undermines Executives' Decisions", *Harvard Business Review*, July 2003. https://hbr.org/2003/07/delusions-of-success-how-optimism-undermines-executives-decisions
- Daniel Kahneman and Amos Tversky, "Intuitive Prediction: Biases and Corrective Procedures", Decision Research technical report PTR-1042-77-6, 1977. https://apps.dtic.mil/sti/pdfs/ADA047747.pdf
- Bent Flyvbjerg, "From Nobel Prize to Project Management: Getting Risks Right", *Project Management Journal* 37(3), 2006, 5-15. https://doi.org/10.1177/875697280603700302
- Richards J. Heuer Jr., *Psychology of Intelligence Analysis*, CIA Center for the Study of Intelligence, 1999, chapter 8, "Analysis of Competing Hypotheses". https://www.cia.gov/resources/csi/books-monographs/psychology-of-intelligence-analysis-2/
- Michael Nygard, "Documenting Architecture Decisions", Cognitect, 15 November 2011. https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions
- Martin Fowler, "Architecture Decision Record", martinfowler.com. https://martinfowler.com/bliki/ArchitectureDecisionRecord.html
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. ISBN 978-0-321-12521-7.
- Martin Fowler, "Ubiquitous Language", martinfowler.com, 31 October 2006. https://martinfowler.com/bliki/UbiquitousLanguage.html

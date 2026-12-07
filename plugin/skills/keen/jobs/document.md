# document

Writes down who the product is for and the design it already has: PRODUCT.md (who uses it and how it should feel) and DESIGN.md (its colours, text sizes, spacing, shapes, components and the reasons behind them). Every later job reads both.

Interactive. Writes or updates PRODUCT.md, DESIGN.md or both. Changes no screen.

## The idea

PRODUCT.md lets a critique judge against this product and not against design in general. DESIGN.md is the product's memory: every editing job says "use the project's own values", and when nobody has written them down, each job guesses them again from the code, slightly differently each time. DESIGN.md is written from what is really on the screens, by measuring, and not from what anyone meant to build. Where the screens disagree with each other, the file does not record both: it asks which one is right.

## Which file

Write whichever the request and the project need:

- **PRODUCT.md** when it is missing, when the request is about who the product is for, or when the job was typed as `init`.
- **DESIGN.md** when the product has screens and the design is not written down, or the request is about the design system.
- **Both**, PRODUCT.md first, when neither exists and there are screens to read, unless the job was typed as `init`: then PRODUCT.md only, with DESIGN.md offered as the next step. With nothing built yet, write PRODUCT.md only and say DESIGN.md comes once there are screens.

Whatever exists already is read first and never overwritten, whatever tool wrote it.

## Steps

1. **Learn what you can without asking.** For PRODUCT.md: read the README, the home or landing screen, the sign-up flow, the navigation labels and any marketing copy, and open the running product if you can. Draft an answer to every item in "What goes in PRODUCT.md". If PRODUCT.md already exists, say in three lines what it covers and what is missing from that list.
2. **For DESIGN.md, pick the screens that matter**: the four to six a person uses most. PRODUCT.md usually says which. If there is already a DESIGN.md, read it first; this job then checks it against the screens and updates it.
3. **Measure each screen**, at 390 and 1440 wide. Open it, capture it, and run `node <skill-dir>/scripts/measure.mjs`, running what it prints inside the page. Collect the text styles (size, weight and line height), font families, colours and corner shapes with how often each is used; they are under `variety`. Spacing and shadows are not measured: read them from the stylesheet. Read the theme or token file too, if there is one, for the names the code already uses.
4. **Find the system inside the numbers.** For each kind of value, the ones used often are the system and the ones used once or twice are strays. Write down the system. List the strays separately.
5. **Find the repeated parts**: buttons, fields, cards, lists, menus, dialogs, messages. For each, note its variants and where a good example lives.
6. **Collect the decisions.** Read the notes people left in the code and in PRODUCT.md about why something is the way it is. A decision with its reason is the most valuable line in the file, because it stops the next job from undoing it.
7. **Ask once, for both files together.** One message, with each question carrying your drafted answer or recommendation so a "yes" is enough. For PRODUCT.md, ask only what the project could not tell you, six questions at most (typical gaps: who exactly uses it, what they are in the middle of when they open it, what it must never feel like); when PRODUCT.md existed, ask whether to fill its gaps. For DESIGN.md, put every real conflict: "Buttons have 6px corners on four screens and 10px on two. Which is right? I'd say 6px." Do not ask about strays that are plainly mistakes.
8. **Write once the questions are answered.** The answers are the yes; do not ask again. In an existing PRODUCT.md, add only what was approved, keeping its wording and structure. If nobody answers, or you are running where nobody can, write PRODUCT.md from your drafted answers with each guessed line marked "(guessed: check this)", and put each unanswered DESIGN.md conflict under Open questions with your recommendation; do not ask it a second time in the report.
9. **Check what points at them.** Search the project for mentions of PRODUCT.md and DESIGN.md (the agent instruction files, the README) and say if any now describes something the files do not hold.

Both files go in the project root, beside the README. When the product is one folder of a larger repository, they still go in the repository root unless an agent instruction file there says each product keeps its own notes.

## What goes in PRODUCT.md

Keep it under one page. Short sentences. No adjectives that could describe any product ("clean", "modern", "intuitive").

- **What it is**, in one sentence a stranger would understand.
- **Who uses it.** One to three kinds of people, each with what they are trying to get done and how much patience they have. A real example beats a persona.
- **The moment of use.** Where they are and what they are doing when they open it: at a desk for an hour, or on a phone for ten seconds between other things.
- **The one thing each main screen is for.** A line per screen. If a screen has two jobs, write both and note it.
- **How it should feel**, as three plain contrasts: "calm, not sparse", "dense, not cramped". The second half of each is the mistake to avoid.
- **What must never happen.** The failures that would cost trust: a wrong number shown as right, a lost draft, a surprise charge.
- **Products it should sit beside.** Two or three the users already know, and what to take from each.

## What goes in DESIGN.md

Keep it under 200 lines. Someone should be able to read it in five minutes.

| Section | Holds |
|---|---|
| How it should feel | Three or four words, and one sentence on what that rules out |
| Colour | Each colour's name, value and purpose. Which pairs are used for text, with their measured contrast |
| Text | The ladder: each style's purpose, size, weight and line height. The font families and where each is used |
| Space | The set of spacing values, and the usual gap inside a group and between groups |
| Shape | Corner sizes, border weight and colour, the shadows in use and what each is for |
| Components | Each repeated part, its variants, and where the best example lives |
| Words | How the product addresses people, its names for its own things, and any words it avoids |
| Sizes | The screen widths the product supports and what changes at each |
| Decisions | Each choice someone made on purpose, with the reason and the date if known |
| Open questions | Conflicts nobody has settled yet |

## Rules

- **Record what is there.** Do not improve the design in the file. If a colour fails contrast, record it and list it under open questions with the measured ratio.
- **Purpose before value.** "Accent: things you can press" is useful to the next job. A bare value is not.
- **Plain words.** The owner reads these files too. Explain a term the first time it appears.
- **Do not copy the code.** Name where the values live and keep the file about meaning.
- **Keep what was there.** When updating either file, keep every decision already written unless the person says it has changed.

## What comes next

Offer as next steps: `/engineer refactor` if the strays are many, to move them onto the system without changing how anything looks; `/keen colour` or `/keen type` if the measurements showed text that is hard to read.

## Report

Follow the report shape in SKILL.md. In "What happened", say which files were written. For DESIGN.md, say how many screens were measured and what was found in plain numbers ("five text sizes do most of the work; nine more appear once or twice"). The Keen page for this job has no screenshot and no problems; `also` lists the guessed PRODUCT.md lines to check. "What you need to do" is to read the files once and correct anything that sounds wrong; name the open questions that are left, without asking them again. Under Details, the strays with where each appears. Under "Not checked", the screens you did not measure.

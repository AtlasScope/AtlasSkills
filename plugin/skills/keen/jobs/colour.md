# colour

Gives a screen a small set of colours where each one has a purpose, and makes sure everything can be read. Also answers to `/keen color`.

Aggressive. Edits files. Does the whole screen in one go.

## The idea

Colour on a screen does three jobs: it shows what can be pressed, it shows what state something is in, and it sets the mood. It fails when one colour is asked to do two of those, so that the same blue means "link", "selected" and "information", or when there are so many colours that none of them means anything. The fix is fewer colours, each with one purpose, used the same way everywhere. Most of a good screen is not coloured at all.

This job does not add colour to a palette that is small on purpose. If DESIGN.md or the code's notes set a limit ("four colours", "no accent but the dots"), the limit stands; the job is then to find what strays from it and what cannot be read. If the person asked for more colour, say what the rule is and ask whether it is changing before adding any.

## Finishing only

When the colours already have their purposes and only look unfinished (also as part of `polish`), do these two passes and nothing else, skipping steps 4, 5 and 8 below:

1. **Colour.** Every colour is a named project colour, and the greys are from one family. Contrast is at least 4.5 to 1 for text and 3 to 1 for large text and the edges of controls (WCAG 2.2, 1.4.3 and 1.4.11); measure the ones that look close. Where DESIGN.md and the screen disagree, DESIGN.md wins: a stray moves to the nearest colour the file names, not to whichever stray is most common; if the file's colour would look wrong here, leave the stray and list it as a question. Do not introduce a colour the project lacks when an existing one is within a step of it. With no palette written down, take the colours used most on this screen as the set and say so.
2. **States.** Capture the main button and one link with the pointer over them and with keyboard focus (press Tab until each is reached); two controls are enough to see whether those states exist and match. Every control has hover, pressed, keyboard focus and disabled states, consistent with each other and taken from the set. Focus is clearly visible (WCAG 2.2, 2.4.7). Nothing shifts position when a state changes.

Report how many fixes were made, with each value before and after under Details.

## Steps

1. **Capture before**, at 390 and 1440 wide, in light and dark if the product has both.
2. **Count and measure.** Run `node <skill-dir>/scripts/measure.mjs` and run what it prints inside the page. `variety.textColours` and `variety.backgroundColours` say how many colours are in use. `text.lowContrast` lists every piece of text that fails, with its measured ratio.
   Then read the source: `node <skill-dir>/scripts/colour.mjs scan <the project's source folder>` counts every colour value written in the code, groups the ones that look the same, and says how many sit in a named variable and how many are written straight into a rule. Several spellings in one group are one colour written several ways; a group used once is usually a stray.
3. **Find the project's palette**: DESIGN.md, then the theme or token file. If there is one, this job moves stray colours onto it and does not build a new set: skip steps 4 and 5, and still do steps 6 to 9. If there is none, build the set in step 4 and say so. If the person wants to choose a new palette from scratch by looking, offer `/studio` (its colours studio draws whole palettes on the product's own parts) as the next step when it is installed, and do not invent a brand colour here.
4. **Give each colour one purpose.**

   | Purpose | How many | Used for |
   |---|---|---|
   | Neutrals | One family of greys, nine to eleven steps from near white to near black | Backgrounds, text, borders, dividers. Most of the screen |
   | Accent | One | Things that can be pressed, and the one thing on the screen that matters most |
   | Status | Up to four: success, warning, danger, information | Only to report state. Never as decoration |

   Anything on the screen that fits none of these loses its colour.
5. **Build the steps evenly, with the instrument, not by eye.** `node <skill-dir>/scripts/colour.mjs ramp <colour>` builds a scale from one colour: lightness stepped evenly in OKLCH (the colour space CSS provides to match what the eye sees), every step a colour a screen can show, the colour you gave kept exactly, and each step's contrast on white and on black beside it. `neutrals <accent>` builds the greys, leaning slightly toward the accent so they sit together. Add `--css` for variables to paste. Even steps in ordinary hex values look uneven, which is why this is computed. Keep pure black and pure white for the rare case that needs them.
6. **Fix every pair that fails**, using the table below. `colour.mjs fix <text> <behind>` gives the nearest lightness of the text colour that passes and keeps its hue, so the palette still looks like itself; add `--min 3` for a control's edge or large text. `matrix` shows every pair in a set at once.
7. **Check the colours that carry meaning against each other.** `colour.mjs blind <success> <warning> <danger> <information>` (and any chart colours) shows each as red-blind, green-blind and blue-blind people see it and lists the pairs that merge. A pair that merges needs a second cue wherever the two appear together. The cue is a word people can see ("Overdue" beside the dot) whenever there is room, because a word needs no learning. An icon whose meaning is already familiar (a tick, a warning triangle) comes second. Abstract shapes, patterns and lightness steps are for charts and dense maps where words will not fit, and then they need a key. A label only a screen reader gets, or a tooltip, does not count: sighted people who cannot tell the colours apart never see it. After adding words, look at the narrow width again; a new label must not be cut off.
8. **Do the same for dark mode** if the product has one. Dark mode is its own set of pairs, not the light one reversed: surfaces get lighter as they come forward, and strong colours are toned down so they do not glare.
9. **Capture after**, run the measuring script again, and report on the Keen page with the before and after shots.

## What must be readable

Contrast is how much one colour stands out from the colour behind it, as a ratio from 1 to 1 (invisible) to 21 to 1 (black on white).

| Pair | At least | Standard |
|---|---|---|
| Text on its background | 4.5 to 1 | WCAG 2.2, 1.4.3 |
| Text of 24px and up, or 18.66px and up in bold | 3 to 1 | WCAG 2.2, 1.4.3 |
| The edge of a field, a checkbox, a switch, and any icon that carries meaning | 3 to 1 against what is beside it | WCAG 2.2, 1.4.11 |
| The outline on the focused control | 3 to 1 against what is beside it | WCAG 2.2, 1.4.11 and 2.4.7 |
| Text on the accent colour, such as a button label | 4.5 to 1 | WCAG 2.2, 1.4.3 |
| Placeholder and hint text | 4.5 to 1 | WCAG 2.2, 1.4.3 |
| Disabled controls | No minimum, but they must still look like they are there | WCAG 2.2, 1.4.3 exception |

## Rules

- **Never colour alone.** About one man in twelve cannot tell red from green. An error has an icon and words as well as red. A status has its name written beside its colour. A required field has a mark. A line on a chart has a label or a pattern. A link inside text is underlined (WCAG 2.2, 1.4.1).
- **One accent, used sparingly.** If everything pressable is the accent and nothing else is, people learn what can be pressed. One filled accent button per screen.
- **Status colours mean status.** Red is for danger and failure only. If the brand colour is red, the danger colour needs to look different from it, or carry an icon every time.
- **A colour only some screens can show needs a fallback.** `colour.mjs show <colour>` says whether an ordinary screen can show a colour or only a wide-colour one (recent phones and laptops), and gives the nearest colour every screen can show. Write that one first and the vivid one after it.
- **Use the name, not the value.** Each colour is defined once, named for its purpose ("text", "border", "danger"), and used by that name. A raw colour value in a screen's own code is a stray.
- **States come from the set.** Hover, pressed and selected are the next step along the same scale, not a new colour.

## Checks before you report

- The measuring script shows no text below its minimum, in light and in dark. Text over a photo, video or drawing is not measured by the script: it lists each one, and you look at them.
- The count of colours went down, or stayed the same with every one now from the set.
- Seen in greyscale, the screen still makes sense: the main action still stands out and every status can still be told apart.
- Positions, sizes and wording are unchanged, apart from a status word or icon added in step 7.

## Report

Follow the report shape in SKILL.md. In "What happened", give the two numbers a person can hold on to: pieces of text that were hard to read before and after, and colours in use before and after. Leave out a number that did not move. Compare counts at the same width; a part hidden at one width takes its colours with it. Explain contrast once, the first time it appears. Under Details, each pair you changed with its ratio before and after, and the files. Under "Not checked", dark mode if you could not see it, text over pictures, and any state you did not open.

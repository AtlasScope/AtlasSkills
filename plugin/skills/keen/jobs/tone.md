# tone

Sets how loud a screen is. A screen that plays it safe (flat, soft, timid, forgettable) gets a point of view: what it is really about becomes unmistakable. A screen that shouts (too many colours, weights, borders, shadows or things moving) calms down, so everything stays and stops competing.

Aggressive. Edits files. Does the whole screen in one go, in one direction.

## Which direction

Louder when the person calls it bland, timid, soft, generic or forgettable, or typed `bolder`. Quieter when they call it loud, busy, tiring or cheap, or typed `quieter`. If their words do not say, look at the screen: when the noise counts in "Quieter" step 3 are high, it is quieter; when they are low and nothing stands out, it is louder. Say the direction in the plan.

If there is simply too much on the screen, both directions make it worse: run `/keen distill` first. If the person wants a new direction rather than a stronger or calmer version of this one, that is `/keen create`.

## Louder

A timid screen is not one with small type. It is one that never decided what it is about, so every part gets the same treatment and nothing is remembered. Turning everything up does not fix that: a page with no idea, made bigger and darker, is a louder page with no idea. Boldness is conviction, carried out well. The bold version of a screen is the one where you can say in a sentence what it believes, and every choice on it serves that sentence.

So it starts with the idea and lets the idea pick its means. Sometimes that is scale: one number so large it is the screen. Often it is something else entirely. The content becomes the picture (a timeline drawn as the actual day, a balance drawn as the actual pile). The arrangement breaks from the template because the product's own logic suggests a different order. The words take a voice. A material comes from the product's world. Or most of the screen goes away, and the one thing left on an empty page is the boldest move available. Restraint done with conviction is bold; a dozen loud choices are not. For finding the idea, read "Finding the idea" in [../references/kernel.md](../references/kernel.md); for a single screen, a few minutes of that thinking is enough.

1. **Read what the product is and how it should feel**, from PRODUCT.md, DESIGN.md and the screen itself. A `## Direction` section, if there is one, is the idea to strengthen, not replace. Bold for a bank and bold for a game are different things.
2. **Say what this screen is about in one sentence**, then what would make that unmistakable. Write both down. "The monthly total, which is the only thing anyone opens this for; drawn as the month itself, the spend accumulating day by day" is an idea. "Make the heading bigger" is not. If you cannot write the sentence, ask one question ("What is the one thing someone should take from this screen?") or choose from what the product is for and say you assumed.
3. **Capture before**, at 390 and 1440 wide.
4. **Make the idea real** with the fewest moves that carry it, chosen from the instruments below. Use the project's own fonts and colours unless the idea genuinely needs something they cannot do; then say what you added and why.
5. **Judge it with tests that can fail.** Run the kernel's first-screen and swap tests on the before and the after at about 300 pixels wide, and write each verdict. If the after fails where the before failed, or the honest description is "the same screen, larger", go back to step 2 once; a second fail is reported as a fail. On a screen whose job is a form, the first-screen test asks whether the form's one purpose is unmistakable, not whether something other than the form is loud. Is it still easy to use, with everything the person needs where they would look? Then find the weakest part and fix it.
6. **Look for what the moves broke.** A count now far from its name, a button stranded at the end of a short line, a heading that reads like a label, a drawing that hides a number someone needs. Fix each one or undo the move. A cost you can see and left in place is a fault, not a trade.
7. **Capture after** and report on the Keen page with the before and after shots.

Instruments. Reach for one or two that serve the sentence. They are not steps, and using all of them is decoration.

- **Hierarchy.** One thing wins by a wide margin and the rest steps back to make room. Scale and weight are one way; position, isolation and colour are others.
- **Drawing.** Let the content itself become the image: the data, the product, the place. A drawn thing that carries information is worth more than any decoration.
- **Arrangement.** An order that comes from the product's own logic (a day runs left to right, a recipe runs top to bottom, a comparison sits side by side), not the template's.
- **Material.** Colour and type taken from the product's world, used with conviction: one colour held back for the one thing that matters.
- **Voice.** Words that sound like the product: the heading says the answer, not the category.
- **Subtraction.** Take most of it away. What is left gets the whole screen.

Limits when turning up:

- Every readability rule still holds. Text contrast at least 4.5 to 1, or 3 to 1 for large text (WCAG 2.2, 1.4.3). Body text stays at 16px or more. Nothing scrolls sideways at 320 wide.
- No effects for their own sake: no gradients, glows, shadows or movement added to look impressive.
- Nothing the person can do becomes harder to find. The main action is at least as easy to reach as before. Content moved out of sight is named in the report.
- If the project's DESIGN.md rules out something the idea needs, the file wins. Say what you held back and what carried the screen instead.

## Quieter

A loud screen is one where everything was made to stand out, so nothing does. The person feels it as tiring or cheap without knowing why. Quieter turns down everything that is not the point, so the one thing that should be noticed is noticed without effort. It differs from `distill`: distill takes things away, quieter keeps them and lowers their volume.

1. **Name what should still be noticed** when you are done: the screen's main thing and its main action. Everything else is a candidate for turning down.
2. **Capture before**, at 390 and 1440 wide.
3. **Count the noise.** Run `node <skill-dir>/scripts/measure.mjs` and run what it prints inside the page, for the number of colours, text sizes and corner shapes (`variety`) and of filled buttons, bordered boxes, shadows and endless movement (`noise`). Then count by eye what the script does not: bold runs of text, badges and icons. If the counts are already low, the screen is already quiet: say so, fix only the one or two things that still shout, and report it as a small change.
4. **Turn things down** in the order below. After each, look again; stop when the main thing is the first thing you see.
5. **Capture after**, count again, and report on the Keen page with the before and after shots.

What to turn down, in order:

1. **Movement.** Anything that loops, pulses, slides in or plays by itself stops, unless it reports something that is happening now. Movement is the loudest thing on any screen.
2. **Colour.** Keep the accent for the main action and for things that can be pressed. Status colours stay only where they report a state. Everything else becomes a neutral. Soften large areas of strong colour to a tint.
3. **Filled shapes.** One filled button. The rest become outlines or plain text buttons. Badges and pills that carry no information lose their fill.
4. **Bold.** Bold is for headings and for the one or two words in a block that someone scanning must catch. Unbold the rest.
5. **Lines and boxes.** Replace borders with space where space is enough. Lighten the borders that remain. Remove a box that sits inside another box.
6. **Shadows and effects.** Keep a shadow only where something really floats above the page, such as a menu or a dialog. Remove gradients, glows and blurs that are there for looks.
7. **Capitals, icons and exclamation marks.** Sentence case in place of capitals. Icons only where they are recognised faster than the word. No exclamation marks.

Limits when turning down:

- Quiet is not faint. Text stays at 4.5 to 1 against its background, or 3 to 1 for large text, and the edges of fields and controls at 3 to 1 (WCAG 2.2, 1.4.3 and 1.4.11). Turning text grey until it fails is the common mistake here.
- A control must still look like something you can press, and the focused control must still show a clear outline (WCAG 2.2, 2.4.7).
- Errors and warnings stay loud. They are meant to interrupt.
- No content or control is removed or moved, and no words change. What goes is decoration: a box inside a box, an icon that says nothing, capitals, exclamation marks.

## Report

Follow the report shape in SKILL.md, and offer the other direction as a next step in case this one went too far (`/keen tone` louder after a quieter run, quieter after a louder one).

- **Louder:** in "What happened", give the sentence from step 2 and say in plain words how the screen now carries it. In "What it means", say what someone takes from the screen at first sight that they did not before. Under Details, the moves made and the values that changed. `scripts/fingerprint.mjs` can go there too as a check for habits that crept in, never as evidence that the result is good.
- **Quieter:** in "What happened", give the counts that moved, before and after (colours, filled buttons, bordered boxes, endless movement) and say what a person now sees first. Under Details, the values changed.

Under "Not checked", any state or width you did not capture, and movement if you could not watch the page run.

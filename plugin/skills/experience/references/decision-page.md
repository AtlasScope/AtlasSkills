# The decision page

This file is the same in every AtlasSkills skill that carries it. Read it before you finish any run it applies to.

## When it applies

One run, one page. A run ends in one decision page when either is true:

- the request ran more than one skill (Experience, then Keen), whichever ran first; or
- the run ends with the user choosing between options for what the product should be (Experience `rethink`, a direction from `walkthrough`, or any skill whose result is "pick one of these").

The page is the delivery. Everything else the run wrote (reports, proposals, site maps, tables, prototypes, sketches) is a detail file, linked at the bottom of the page and never handed over on its own. Each skill in the chain writes its findings to its own output folder and passes them on; no skill in the chain opens its own page, posts its own report or sends its own pictures. The last skill to run builds the one page from what all of them found. A skill that finds the chain still has a skill to run leaves the page to that skill.

A run of one skill that already has its own page keeps it: a Keen-only run reports on the Keen page, which is one page.

## Where it goes

Publish the page as an artifact when the tool offers one (a shareable page the person can open on a phone). Otherwise write one self-contained HTML file, with its pictures beside it, in the folder the project's instructions name for such files, or else in the run's output folder, and open it for the person in the tool's browser panel.

The chat reply is two or three lines and the link: the answer, the decision needed, and where to look. Do not paste the page into the chat.

## What it says, in this order

1. **The answer, as the title.** Plain words, a full sentence: "The front page should lead to more than two doors." Under it, at most three sentences on what the person's users would get.
2. **Why: two to four measured facts, each led by a number.** "6 clicks from the front page to News", "None of the three menus links to Search". Numbers come from what was measured in this run; a number nobody measured is left out.
3. **The one decision needed, set apart.** One question, the recommendation already in it, and how to reply: "Reply in chat: yes, or name another option from the switch." If nothing needs deciding, say so there and say what happens next.
4. **The picture.** What users would see, drawn as described below. Beside the question on a laptop, with the size table and detail filling the column under the question so a tall picture leaves no empty space; under the question on a phone.
5. **The size of each option**, in a small table: the option, what changes, roughly how long, and which links move. Mark the recommended row.
6. **Detail last, collapsed.** What happens after a yes, earlier decisions this reverses (with their dates), what was not checked, and the paths of the detail files. Commands, file names and framework vocabulary appear only here.

Words stay plain throughout. Use the product's own names for its screens, not the code's names.

## The picture

One picture, switchable. It shows the product's real screen, with a switch between Today and each option, and a second switch between Phone and Desk. The options are compared in place, one at a time, at the same size. Do not stack one mock-up per option down the page. When the screen does not exist yet, there is no Today: the switch holds the options only.

Under the picture, a caption that changes with the switch: what the option in view is best at, what it costs, and, on the recommended one, a "Recommended" mark. Open the page on the recommended option.

**Draw in the product's real look.** Where the project has a DESIGN.md, a design system, real assets or a running app, the drawn screens use its colours, type, imagery, logo and real content (this week's real stories, real names, real counts), at phone and desk width. Take the values from the project's files; copy its images and logo next to the page. Grey wireframes are only for a project with no visual system yet, and then the caption says so.

The drawn screens are pictures, not working controls: mark the screen's container `data-screen` so the checker leaves its parts alone, and keep the person's taps for the switches.

## The page's own frame

Keep the report apart from the product. The frame carries the AtlasScope header (the wordmark and the names of the skills that ran, such as "Experience · Keen") and is otherwise plain: one quiet ground, one readable text face, hairlines instead of boxes, no textures, grids, gradients, paintings or display lettering. The product's look appears only inside the drawn screens. A report dressed as the product reads as a copy of it, and both get harder to read.

## Built for a phone

- Every switch, button, link and row that opens is at least 44 pixels tall and wide.
- Nothing scrolls sideways at 390 pixels wide, on any option at either size.
- On a phone the drawn screen shows at its full length, as part of the page. No scrolling area inside the scrolling page.
- The size table folds into one block per option on a phone.

## Build and check it

Start from `<skill-dir>/assets/decision-page.html`. It already has the AtlasScope header (replace `{{TOOL}}` with the skills that ran), the frame, the order, both switches, the caption and the collapsed detail, and it meets the phone rules. Replace its sample words, fill the table, and draw each option's screen in its `SCREENS` list.

Before publishing, open the page in a browser and run the checker: `node <skill-dir>/scripts/decision-page.mjs` prints a script, which you hand whole and unchanged to the tool's way of running JavaScript in the open page. Run it at 390 wide and again at 1280 wide. It flips through every option at both sizes and returns `problems` and `notes`. Fix every problem and run it again until there are none. Then look at each option yourself at both sizes, as the person will.

Not checked by the script, so check it by eye: that the drawn screens look like the product, that the facts are true, and that the question can be answered with one word.

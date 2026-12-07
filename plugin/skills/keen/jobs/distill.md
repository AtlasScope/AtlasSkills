# distill

Decides what is on a screen and where it sits: takes away what the screen does not need, then arranges what stays so the one thing the screen is for stands out. On a screen whose content is already right, it only rearranges or only tidies the finish.

Aggressive. Edits files. Does the whole screen in one go.

## The idea

A screen is crowded when things that matter a little are shown as loudly as the thing that matters most. Distilling is deciding what the screen is for and making everything else quieter, later or gone. Making things smaller so they all fit is the opposite of this job.

People do not read a screen. They look for the biggest thing, then for what sits near it. Arrangement is how a screen tells them, without words, what matters most and what belongs together. Two rules carry most of it. Things that are close are read as related, so the space between groups must be clearly larger than the space within them. And size, weight and position are a ranking, so the thing the screen is for must win that ranking outright.

## How far to go

- **Crowded, busy, or they ask to simplify**: all three parts below, in order.
- **The right things are there, in the wrong place or order, or nothing stands out** (also when the job was typed as `layout`): "Arrange what stays" and the finishing passes. Nothing is cut, merged or hidden; positions and weight change.
- **Right, but it looks unfinished or sloppy** (also as part of `polish`): the finishing passes only. Nothing moves, nothing is removed, and the words stay the same.

Say in the plan which of these you are doing.

## Steps

1. **Name the screen's one job** from PRODUCT.md or from the screen itself. Write it in one sentence. If you cannot, say so in one line and run `critique` instead. Then rank what is on it: the one thing that matters most, the things that support it, and everything else.
2. **Capture before**, at 390 and 1440 wide. Look at each capture small (save a copy about 300 pixels wide, or view it zoomed far out) and write down what stands out when you cannot read the words. That is the screen's ranking today. For the finishing passes, also capture the main button and one link with the pointer over them and with keyboard focus (press Tab until each is reached).
3. **Find the project's values**: DESIGN.md first, then the theme or token file, then the values used most on this screen. If there is no spacing set, use steps of 4 (4, 8, 12, 16, 24, 32, 48, 64) and say so. Where DESIGN.md and the screen disagree, DESIGN.md wins: a stray moves to the nearest value the file names, not to whichever stray is most common. If the file's value would look wrong here, leave the stray and list it as a question.
4. **Take away**, **arrange** and **finish**, as far as this run goes.
5. **Capture after**, same sizes, and check the thumbnail again: the thing that matters most should now be what stands out. Build the page with the before and after shots.

## Take away

1. **List everything on the screen**: every heading, block of text, control, image, badge, divider and box. Take the counts from the measuring script (`onScreen`, and `variety` for text sizes and colours, `noise.borderedBoxes` for boxes).
2. **Sort each item into one of five piles.** When the screen is a list of many like items (a directory, a feed, a table), sort each part of one item, and each thing around the list, not every item: the question is what one row needs to show.
   - **Keep**: the job cannot be done without it.
   - **Quiet**: useful, but it should not compete. Less weight, less colour, less contrast, smaller.
   - **Later**: needed sometimes. Move it behind one click: a "more" menu, an expandable row, a second step, a details view.
   - **Merge**: two things that say or do nearly the same. One survives. If the survivor does not do everything both did, the part that is lost counts as a cut.
   - **Cut**: decoration, repetition, explanation of the obvious, borders and boxes that group nothing.
3. **Ask once, if needed.** Anything in the Cut pile that a person can act on (a button, a link, a setting, a filter) is a capability. List those and ask for a yes before removing them. Everything else, go.
4. **Make the change.**
   - One primary action. Other actions drop to plain buttons or links.
   - Bring the counts down: aim for no more text sizes than the project's ladder has (four or five on most screens) and one accent colour in the part of the screen you are working on, using the project's own values. Sizes that come from the site's shared header and footer are not yours to change here; report the count and leave them.
   - Rewrite labels that need a sentence of help into labels that do not. Remove the help.

## Arrange what stays

On a screen that is a list of equal things (a directory, a gallery, search results), no one item should win. The "thing that matters most" is the way in: the search box, the filter, or the first row. Passes 1 and 3 apply to that, and pass 6 does most of the work. Check that no row is left with one stray item at any width.

1. **Order.** Arrange things in the order a person needs them, top to bottom, and in the reading direction of the language. The screen's main thing and its main action appear without scrolling at 390 wide. Whatever is asked for first sits first. On a phone the main action sits where a thumb reaches, in the lower half or fixed at the bottom.
2. **Grouping.** Things that belong together sit together, and the gap between groups is at least twice the gap inside them. A label sits closer to its own field than to the one above. Group with space first. Add a line only when space is not enough, and a box only when a line is not enough. Remove boxes inside boxes.
3. **One focal point.** One element per screen is largest or heaviest, and it is the thing the screen is for. Lower everything that competes with it: reduce its size or weight before raising the winner. Only one button looks like the main button.
4. **Alignment.** Pick the fewest vertical lines the content can hang from and put every edge on one of them. Left-align text that is read; centre only short, standalone things. Numbers in a column align on the right so they can be compared.
5. **Room.** Give the most important thing the most space around it. Text that is read runs 45 to 75 characters per line; cap the width when the screen is wider than that. Content does not stretch to fill a wide screen just because the room is there. Every gap comes from the spacing set.
6. **Scanning.** A list or table lets the eye run down one edge: the thing people look for (a name, a date, an amount) is first in each row and in the same place every time. Repeated items share one structure.

## Finishing passes

Small inconsistencies in where things sit and what they are drawn with, moved onto the project's own values. A pass that finds nothing is finished; on a tidy screen most will. Stop when the passes are done, not when the change looks big enough. Text styles are `type`'s finishing passes; colours and control states are `colour`'s.

1. **Alignment.** Every edge lines up with another edge on purpose. Text baselines in a row match. Icons sit centred on their labels. Look for anything off by one to three pixels.
2. **Spacing.** Every gap comes from the scale. Things that belong together are closer to each other than to anything else. The same kind of gap is the same size everywhere on the screen.
3. **Shape and depth.** One corner radius per kind of thing. Borders one weight and one colour. Shadows from one set, all cast in the same direction. Nested corners look concentric.
4. **Images and icons.** One icon set at one stroke weight and size. Images have set proportions so the page does not jump while they load, and they are sharp on a high-density display.
5. **Edges of the screen.** Consistent page margins. Nothing touching the edge of a phone screen or sitting under a notch or home indicator.

In the finishing passes: no new components, no layout changes and no copy changes (if a pass turns up something that needs one, list it at the end); do not introduce a value the project does not already have when an existing one is within a step of it; leave motion alone.

## Checks before you report

- The screen's one job is still possible, in the same number of steps or fewer. Do it once.
- Everything moved to Later is still reachable, and you can say where.
- Nothing was shrunk below the project's smallest text size or below a 24 by 24 CSS pixel tap target (WCAG 2.2, 2.5.8).
- The order a keyboard or screen reader moves through the page matches the visual order (WCAG 2.2, 1.3.2 and 2.4.3). If you moved something on screen, move it in the code. Do not reorder with styling alone.
- No sideways scrolling at 320 wide (WCAG 2.2, 1.4.10).
- Nothing was restyled beyond size, weight and the finishing values. Colours and fonts are for `/keen colour` and `/keen type`.

## Report

Follow the report shape in SKILL.md. In "What happened", say what stood out before and what stands out now. When things were taken away, give the counts (items on screen before and after, text sizes before and after) and three short lists in plain words: what went quiet, what moved and where to find it, what was removed. When things moved, say what moved in words a person can check against the screenshots ("the total is now above the list, not below it"). For the finishing passes, say how many fixes were made and name the two or three a person would notice. Under Details, the files, the spacing values used, and the finishing fixes grouped by pass with the value before and after. Under "Not checked", any state or size you did not capture.

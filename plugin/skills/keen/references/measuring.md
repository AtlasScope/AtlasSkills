# Measuring

Read this before the first measurement in a conversation. `<skill-dir>` is the folder SKILL.md is in.

`node <skill-dir>/scripts/measure.mjs` prints a script: one expression, as text. Hand that text, whole and unchanged, to the tool's way of running JavaScript in the open page, and keep what it returns. It is long, so never retype, shorten or edit it. In a browser driven from code, save the program's output to a temporary file, read the file into a string, and pass the string to the page's evaluate call. In a tool whose only way in is a run-JavaScript call, pass the printed text as that call's text, unchanged. It returns how much each piece of text stands out from its background, which controls are too small to press, which have no name for a screen reader, the heading outline, any sideways scrolling, and how many different text sizes, colours and corner shapes are in use. It reads the page and changes nothing.

Three things change its answers, so do them every time:

- **Measure before taking a full-page screenshot.** Some browser tools reset the page when they take one.
- **At phone sizes, make the browser act as a touch device**, not only a narrow window. Many sites enlarge their buttons for touch, and the result says which mode it measured in (`touch`).
- **Scroll the part you care about into view.** Text is checked against what is really stacked under it on screen, which is how a photo placed behind the words is noticed. Text further down the page is checked against its own background colours only.

What the answers mean, where it is not obvious:

- `onScreen` counts the pieces of text, controls, headings and pictures. A job that says how much it removed or added reports these, before and after.
- A control's size is the area that responds to a press. A link stretched over its whole row or card is measured as that row or card.
- `variety.textSizes` covers the whole page, including the site's shared header and footer. When a job works on one screen, judge the sizes that screen adds, and do not chase a count the shared parts set.

If the project's development tools draw a badge or toolbar over the page, hide it or leave it out of the findings.

Capture both the first screen and the whole page. Pin a problem on whichever shows it. Wait for opening animations to settle first. If a whole-page capture comes back with blank bands, the page reveals its content as it scrolls: scroll to the bottom and back to the top, then capture. When an edit changed one small part, show that part (capture the element, or crop to it) so the difference is visible without hunting.

Any job that states a number about the screen uses this script to get it. A number that was not measured is not reported. (Counts of your own edits, such as files changed, are counted directly.) Text over a photo, a video or a drawing cannot be measured this way. The script lists each such piece of text under `overPictureNotMeasured`, and you look at every one at its worst point. To put a number on one: hide the text, capture, and take the lightest (for light text) or darkest (for dark text) colour that fills a real part of the text's box, ignoring single specks; work out the contrast against that, and say the number came from the picture at one moment. A gradient background is checked against its colours. Paint clipped to the letters themselves also goes to `overPictureNotMeasured`. Inspect the painted letters against the underlying surface. The fallback text colour cannot establish that contrast.

Before and after are captured at the same sizes: 390 wide for a phone and 1440 wide for a desktop, unless the job says otherwise.

## Fingerprint

`node <skill-dir>/scripts/fingerprint.mjs` prints a second script, run the same way. Where `measure.mjs` asks whether everyone can use the screen, this asks whose it is. It returns the type (faces and their share of the text, how far the sizes step apart, line length in characters), the colour in OKLCH (the perceptual colour space CSS uses, so hue and lightness mean what the eye sees), the form (corners, shadows, blur, rows of matching cards) and the arrangement (how much text is centred, where the first screen's weight sits). Then it lists `defaults`: the choices most generated interfaces share, such as only stock fonts, an indigo-violet accent, decorative gradients, one corner radius on everything, a centred heading over two buttons, a row of matching cards.

SVG counts: drawn fills, strokes, text and gradients join the readings, and `graphics` says how much of the first screen is drawn.

A default is not a fault. It is a choice nobody made, and the list is a smoke alarm for a dozen common habits. It cannot see an idea, craft or fitness for the people using the product, so an empty list is never reported as evidence that a design is good. Jobs report defaults only when they are relevant to what the person asked.

## Colour, stress and phone

Three more instruments answer questions that reading code cannot. Each file's opening comment is its manual.

| Instrument | What it answers | Used by |
|---|---|---|
| `node <skill-dir>/scripts/colour.mjs <command>` | Runs in the terminal, not the page. `show` a colour in every notation and whether an ordinary screen can show it; `contrast` and `matrix` for pairs; `fix` for the nearest lightness that passes with the hue kept; `ramp` and `neutrals` for an even scale from one colour; `blind` for colours that merge for colour-blind people; `scan <folder>` for every colour written in the source, grouped by look | `colour`, `audit`, `document`, `create` |
| `node <skill-dir>/scripts/stress.mjs <case>` | Prints a script for the page. Swaps the screen's short text for worst-case text (`long`, `unbroken`, `short`, `scripts`, `numbers`) and reports what is cut off, spills, overlaps or scrolls sideways. `stress.mjs restore` puts the words back | `harden` |
| `node <skill-dir>/scripts/phone.mjs` | Prints a script for the page. At a phone size, finds what makes a website feel like a website on a phone: blocked zoom, `vh` heights, fields that zoom or raise the wrong keyboard, bars with no room for the notch, scroll that leaks to the page behind, hover that sticks | `adapt`, `audit` |

A colour value, a contrast ratio or a scale that goes into a file comes from `colour.mjs`, never from memory. Models misremember colour arithmetic with confidence.

## What fits together

Run `node <skill-dir>/scripts/frame.mjs 'tbody tr' '#pay'` with one CSS selector per meaningful group. Evaluate the printed expression as above, awaiting its promise. Use a stable view after scrolling settles. Match the unit itself, including any key labels. Missing matches and boxes without area are separate from boxes outside the view.

For each group compare the count of fully contained boxes, the first match's position and visible area fraction, and the typical height of boxes with area. Coordinates are CSS pixels from the viewport. Intersection includes ancestor clipping. A box can still have invisible or truncated content. For fully contained boxes, `hitMisses` lists zero-based match indices and where a pointer would miss the element and its descendants at the centre or just inside an edge midpoint. A fixed bar can cover the last line even when the centre works. Inspect these in the picture and operate the control. Pointer-transparent layers, rounded edges, focus, zoom and keyboards need direct checks. Never infer attention or usability from fit alone.

Frame clips to the layout viewport even if overflow makes `innerWidth` or `innerHeight` larger. Check the screenshot when these differ from `width` and `height`. For art, select the actual `img`. For `object-fit: cover`, `coverImages` gives the fraction of the loaded source width and height that fits the content box, or null without usable dimensions. Compare the crop with the loaded image. This geometry ignores masks, alignment offsets, overlays and any earlier cropping of the source. It cannot tell whether the subject survives.

# adapt

Makes a screen work properly at other sizes and with other ways of pointing: a phone held in one hand, a tablet, a 13-inch laptop, half a window beside another app, a wide monitor, a finger where a mouse was assumed.

Aggressive. Edits files. Shows every size before and after.

## The idea

Adapting is deciding what matters most at each size and giving it the room. Shrinking the desktop layout until it fits a phone is not adapting, and neither is stretching a phone layout across a monitor.

## Steps

1. **Find out what the product supports.** PRODUCT.md, the project's breakpoints, and whether it is a website, an installed app or both. If they named a size ("fix it on mobile"), that size is the target and the others are checked for damage.
2. **Measure before** at the sizes this product is used at. These cover most products: 360, 390, 768 and 1024 wide, 1280 by 800 (a 13-inch laptop, which is short as well as narrow), 1440 and 1920 wide, and 844 by 390 (a phone on its side). Leave out a size the product does not serve and add any it does. Measure the phone sizes, including the sideways one, as a touch device. Take screenshots only at the target size and at any size where a check fails; a size that passes needs no picture. On a phone size, also capture with the on-screen keyboard open if the screen has a form.
   At the phone sizes, also run the phone instrument: `node <skill-dir>/scripts/phone.mjs` prints a script to run inside the page the same way. It returns `problems` (pinch-zoom blocked, full-height sections sized in `vh` that the browser's bars cut off, fields under 16px that make an iPhone zoom in, fields that raise the wrong keyboard, fixed bars with no room left for the notch and home indicator, a scrolling panel that passes its scroll to the page behind, bars that take over a quarter of the screen) and `notes` (hover styles that stick after a tap, fields the phone could fill in for the person). Fix every problem it lists that is on this screen; judge each note.
3. **Walk each size** through the checks below and note every failure.
4. **Fix**, starting from the smallest size. Use the project's breakpoints and layout tools. Add a breakpoint only where the content breaks, not at a device's width.
5. **Measure after** at every size, capture the sizes you pictured before, and build the page with the before and after shots of the size that changed most. Name the other sizes you fixed in `changes`.

The fingertip count (`controls.under44`) matters only where `touch` is true. On a desktop size with a mouse, ignore it. Small controls in the site's shared header and footer are outside this screen: list them, with a count, as a next step for whoever owns those parts.

## Checks at every size

- **Nothing scrolls sideways** and nothing is cut off, across or down. Content reflows down to 320 CSS pixels wide (WCAG 2.2, 1.4.10). A wide table or chart may scroll inside its own box, with a visible cue that it does. A fixed panel or dialog taller than the window scrolls inside itself, so its last button can be reached on a short laptop screen.
- **The screen's one job is visible without hunting.** On a small or short screen the main content and main action come first. Secondary panels move below or behind a tap.
- **Lines of text stay readable**: roughly 45 to 75 characters on large screens, and never so wide they span a monitor.
- **Nothing depends on hover.** Anything revealed by hovering has a tap or focus equivalent (WCAG 2.2, 1.4.13).

## Checks for small screens and touch

- **Tap targets** are at least 44 by 44 points (Apple's Human Interface Guidelines) or 48 by 48 density-independent pixels (Material Design), with space between neighbours. The floor is 24 by 24 CSS pixels (WCAG 2.2, 2.5.8). Enlarge the tappable area, not necessarily the icon.
- **The main action is within thumb reach**: lower half of the screen for something used constantly.
- **Text is at least 16 CSS pixels in form fields**, so a phone browser does not zoom the page when a field is focused.
- **It behaves like something made for a phone.** Full-height sections use `dvh` with `vh` as the fallback line before it, so the browser's bars do not cut them off. Hover styles sit inside `@media (hover: hover)` so they do not stick after a tap, and touch gets its own pressed state. A scrolling sheet or drawer keeps its scroll to itself (`overscroll-behavior: contain`). Pinch-zoom is never switched off (WCAG 2.2, 1.4.4).
- **System areas are respected**: content clears the notch, the rounded corners and the home indicator, and stays visible above the on-screen keyboard.
- **Navigation fits**: a long horizontal menu becomes a pattern that fits the width, with the current place still shown.
- **Fields ask for the right keyboard** (email, number, phone) and allow password managers and paste.
- **Gestures have a visible alternative.** Anything done by swiping or dragging can also be done with a tap (WCAG 2.2, 2.5.7).

## Checks for large screens

- **Content has a maximum width** and extra space is used on purpose: a second column, a persistent side panel, more rows. Not wider gaps alone.
- **Related things stay near each other.** A button at the far right of a 1920 pixel row is far from the row's label.
- **Keyboard and pointer are served**: visible focus, sensible tab order, and controls that do not need touch-sized spacing can sit closer.

## Limits

- Keep every capability at every size. If something truly cannot work on a phone, say so and ask before hiding it there.
- Do not change the look at the size that already worked unless a fix requires it, and list it if so.
- An app installed on a phone or tablet is `/keen native`, which follows the platform's own layout rules. If you run this job on one anyway, say which of these checks you applied and which you left to the platform.

## Report

Follow the report shape in SKILL.md. "What happened" names the sizes that were broken and are now fixed. Then one line per size: fine already, fixed, or still has a problem. Under "Not checked", every size and device you could only emulate and not see on real hardware. A desktop browser window 390 wide is not Safari on an iPhone: the keyboard, the address bar that slides away and the way a drag starts all differ, so say which browser produced the result.

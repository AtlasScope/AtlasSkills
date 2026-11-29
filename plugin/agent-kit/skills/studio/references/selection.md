# Selection studio

Build with `--modules selection` (or `button,palette,type,spacing,selection`). It designs every way a person picks something: checkboxes and radio buttons, switches, chips, segmented controls, choice cards and a slider. Everything is drawn with the foundations in the session (Palette colours, Typography fonts, Surface corners, Spacing sizes, Motion timing) and with the project's own words. In the working preview every control really toggles. The Notify list has a Select all box that goes to the mixed state.

## What the agent fills in: `PROJECT.selection`

```js
selection: {
  measured: true,                        // true only when `today` was read from the project's code
  today: { box: 'rounded', sw: 'pill', chip: 'filled', seg: 'slide', card: 'edge', sel: 'kit', size: 20, hit: 12, move: 'draw', speed: 'kit', off: 'soft', dis: 'faded', slider: 'thin' },
  drop: [],                              // group ids to hide: box sw chip seg card sel size move slider off
  words: {                               // the project's own option names; each is optional
    checks: ['Product updates', 'Billing alerts'],      // checkbox labels
    radios: ['Monthly', 'Yearly'],                        // radio labels
    toggles: ['Dark mode', 'Email digest'],               // switch labels
    chips: ['All', 'Open', 'Closed', 'Mine'],             // filter chips
    segments: ['Day', 'Week', 'Month'],                   // segmented control (3 or 4 short words)
    cards: [['Starter', 'Free for one person'], ['Team', '$12 per seat']],   // [title, one line]
    slider: { label: 'Seats', min: 1, max: 50, unit: '' } // slider label, range, unit
  }
}
```

Every key is optional. Without `words` the studio uses `PROJECT.context` rows and links (the first rows name checkboxes, switches and cards; links name radios, chips and segments), then generic stand-ins. Read `today` from the project's real controls: the checkbox component's size, whether switches have words, how a chosen chip looks, and the touch size.

## State keys

| key | meaning | values |
|---|---|---|
| box | checkbox and radio style | classic, rounded, circle, tile, bold, minimal, colour |
| sw | switch style | pill, flat, square, icons, words, thin |
| chip | chip style | filled, outline, soft, tick, remove, dot, tag |
| seg | segmented control style | slide, raised, line, boxed, separate, words |
| card | how a chosen choice card shows | edge, badge, radio, tint, ring, lift |
| sel | colour of chosen controls | kit (From Palette accent), text, ok, fill, warn |
| size | size of the mark, px | kit (From Spacing: half the control height, 16 to 28) or 12 to 40 |
| hit | extra height around the mark that is still part of the control, px | 0 to 24 |
| guide | tint the touch areas | off, on |
| move | how the tick, dot or knob arrives | draw, pop, spring, fade, none |
| speed | how long it takes | kit (From Motion), quick 120ms, steady 240ms, slow 420ms |
| slider | slider style | thin, thick, notched, ring, bubble |
| off | edge of unselected controls | faint, soft (the palette's control colour), clear, bold |
| dis | disabled look | faded, grey, dashed, hatched |

`sel` picks the palette roles accent, text, ok, fill or warn. `off` picks the roles line, control, text3 and text2. States shown: off, on, mixed, focused, disabled.

## What other studios and the page get

Nothing: the studio does not share values and has no part in the shared example page.

The proposal lists each decision as a rule a builder can apply: sizes and radii, the unselected edge colour, the chosen colour with its on-top colour, touch height, duration and easing, the aria roles to use, the focus ring (2px, 2px away) and the reduced-motion rule.

## Warnings

Only real problems: controls under 24px tall (under 44px on a touch screen, softly), on and off told apart only by colour (colour-only boxes, soft chips, tinted cards), an unselected edge too faint to see (under 3 to 1 against the page when both colours are known, or the faint hairline), and a chosen colour too close to the page.

## Adding choices later (`more.js`)

```js
'selection.box': [['squircle', 'Squircle', 'A softly squared box with extra-round corners.']],
'selection.sw': [['pillbig', 'Big pill', 'A large pill with a roomy knob.']],
```

An added value lands as a class on the drawing: `se-<key>-<value>` (for example `se-box-squircle`). Style it in `more.css` with the same parts the built-in styles use: boxes and dots `.se-bx` (with `.se-tick`, `.se-dot`, `.se-dash`), switches `.se-tr` and `.se-kn`, chips `.se-chip`, segments `.se-seg` and `.se-sg`, cards `.se-card`, slider `.se-sl`; on is `.is-on` and mixed `.is-mixed`. Unstyled values fall back to the first style of that kind. Values the studio sets for you are `--se-sz`, `--se-on`, `--se-onfg`, `--se-edge`, `--se-t` and `--se-e`. Words follow the usual rules: a plain name, one plain sentence, no jargon. Run `studio.mjs check` after every edit.

# Feedback studio

Build with `--modules feedback` (or `button,palette,type,feedback`). It designs how the product talks back: messages and toasts (success, warning, error, information), loading, progress, empty states and the success moment. It draws with the shared kit, so colours (ok, warn, bad, accent), fonts, corners, room, timing and icons follow Palette, Typography, Surface, Spacing, Motion and Icons when they are open, and fall back to a calm default when they are not. The working preview has buttons that raise each kind of toast, run progress, and flip the page between a list, loading and empty.

## What the agent fills in: `PROJECT.feedback`

```js
feedback: {
  measured: true,                         // true only when `today` was read from the project's code
  today: { style: 'edge', place: 'topr', hold: 5, loading: 'shimmer' },
  drop: [],                               // group ids to hide: style tone place loading empty voice hold progress icons moment
  thing: 'reports',                       // what the list holds, plural, used in "No reports yet"
  item: 'Weekly summary',                 // one real item name; defaults to the first list row of PROJECT.context
  messages: {                             // the project's own messages: [title, sentence, action label]
    ok: ['Saved', 'Weekly summary is saved.', 'View'],
    warn: ['Needs a look', 'This report has no recipients.', 'Review'],
    bad: ['Could not save', 'Check your connection and try again.', 'Try again'],
    info: ['Update ready', 'A new version is available.', 'Refresh'],
  },
  loading: 'Loading reports',             // the project's loading line
  empty: ['No reports yet', 'Reports you create will show up here.', 'New report'],  // title, sentence, first action
}
```

Every key is optional. With `messages` present a first voice, "Your words", appears and is the default; without it the studio uses stand-ins in five voices (plain, warm, brief, playful, formal) built from `thing` and `item`. The empty state's action falls back to the main action label (`K.w.action`). Measure from the project's toast, alert and empty-state components; record `today` keys with the values below. With `measured:false`, corners and timing start as "From Surface" and "From Motion".

## State keys

| key | meaning | values |
|---|---|---|
| style | how a message looks | soft, solid, edge, outline, quiet, pill, banner, card |
| corner | message corners | kit (From Surface), sharp, soft, round, pill |
| tone | how loud the status colours are | vivid, balanced, calm, muted, faint |
| tint | share of status colour in the background, % | 4 to 30 |
| place | where toasts arrive | topc, topr, botc, botr, botl, near (beside what changed) |
| width | toast width, px | 260 to 460 |
| loading | what shows while waiting | spinner, shimmer, bar, dots, pulse, bars, ring |
| empty | empty-state picture | picture, icon, words, dashed, ghost, zero |
| voice | how the words sound | project (only with `messages`), plain, warm, brief, playful, formal |
| hold | seconds a toast stays; 0 means until closed | 0 to 20 |
| timing | how toasts move | kit (From Motion), quick, smooth, slow, springy, none |
| prog | progress style | bar, hair, ring, steps, count, segments |
| icon | the mark at the front | kit (From Icons), circle, ring, dot, none |
| lead | bold lead word or sentence only | word, none |
| moment | success moment | tick, quiet, burst, pop, ripple |

Choosing a look never changes `voice`. Values outside the ranges are clamped; an unknown value (added later through `MORE`) must be a lowercase word with digits and hyphens, and is drawn from the base style.

## What other studios and the page get

Nothing is shared with other studios. The example page: `scene(s)` sets `--sc-fb-*` properties and the status line (`.sc-status`: Saved, Needs a look, Failed) takes the chosen message style, tone, corners and mark (dot, check/alert/cross glyph, disc, ring, or none), and `.sc-badge` takes the style, tone and corners too.

## Warnings

Only real problems: kind of message shown by colour alone (no icon, or only a dot, and no lead word); toasts that leave in under 4 seconds; words that are too faint against their tint or fill (under 4.5 to 1, worked out for each of the four kinds).

## Proposal

Notes cover the message component (style, tone, tint, corners, icon, lead word), toasts (place, width, stay time, motion, live region roles), waiting (loading, progress, empty state with its first action, success moment) and a sample of the chosen voice. Reach: the shared message components, or only the messages shown.

## Adding choices later (`more.js`)

```js
'feedback.style': [['ribbon', 'Corner ribbon', 'A small coloured ribbon folded over the top corner.']],
'feedback.loading': [['orbit', 'Orbit', 'A dot circling a larger one.']],
'feedback.look': [['quietmail', 'Quiet mail', 'Outlined, muted, bottom left, brief.',
  { set: { style: 'outline', tone: 'muted', place: 'botl', hold: 5, voice: 'brief' } }]],
```

A new value becomes classes on the drawing root: `fb-style-ribbon`, `fb-loading-orbit`, and so on (`fb-<key>-<value>` for style, tone, place, loading, empty, icon, moment). Style it in `more.css` with selectors that begin `.fb`; messages are `.fb-msg.fb-st-<style>` and carry `.fb-t-ok`, `.fb-t-warn`, `.fb-t-bad` or `.fb-t-info`; loading is `.fb-load.fb-l-<value>`; empty states are `.fb-empty.fb-e-<value>`. The status colour of a message is `--fb-s`, its tint `--fb-bg`. Words follow the usual rules: a plain name, one plain sentence, no jargon. Run `studio.mjs check` after every edit.

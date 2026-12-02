# Cards studio

Build with `--modules cards` (or `palette,surface,spacing,motion,cards`). It designs how a collection of things is shown: what a card holds, what comes first, how cards and lists are laid out, where actions go and how a card answers a pointer. Material (fill, line, corners, shadow) belongs to the Surface studio; cards follow it by default ("From Surface"), and likewise Spacing for room and Motion for timing. Pictures are drawn in code from the palette's colours, never images. Titles are the project's list rows (`CX.rows`).

## What the agent fills in: `PROJECT.cards`

```js
cards: {
  measured: true,                 // true only when `today` was read from the project's code
  today: { anatomy: 'photo', edge: 'divided', layout: 'grid', list: 'inset', act: 'whole', resp: 'lift', density: 'regular', lines: 2 },
  drop: [],                       // group ids to hide: anatomy hierarchy layout lists actions pointer density details pictures selected
  items: [                        // optional extra things, after the project's list rows (at most 8 in all)
    { title: 'Spring catalogue', detail: 'Updated today', tag: 'New', number: '1,280', price: '$24', by: 'Maya Chen', time: '2h ago', text: 'A longer sentence for the cut-off lines.' }
  ],
}
```

Only `title` is required per item. Missing `detail`, `tag`, `number`, `price`, `by`, `time` and `text` get plain stand-ins, so say in `PROJECT.sources` which were real. Cards use the first rows of `PROJECT.context.rows` (`[title, detail, tag]`) before `items`; with neither, four stand-in rows are used. The main action label and secondary text come from the project's words. Measure `today` from the real card component (picture position, border and shadow, grid columns, action placement, hover styles).

## State keys

| key | meaning | values |
|---|---|---|
| anatomy | what a card holds | photo, side, overlay, text, number, person, product, row |
| edge | card edge | kit (From Surface), accent, top, divided, borderless, filled |
| hier | order of the words | title, kicker, meta, badge, big, rule |
| layout | collection layout | grid, two, masonry, scroller, stack, feature |
| list | list style | divided, inset, cards, table, avatars, thumbs, timeline |
| act | where actions go | footer, menu, whole, quiet, hover, both, none |
| resp | pointer response | lift, outline, tint, zoom, arrow, none |
| speed | response timing | kit (From Motion), fast 120ms, medium 240ms, slow 420ms |
| density | room in and between cards | kit (From Spacing), snug, regular, roomy, spacious |
| meta | small facts | none, time, people, tags, all |
| lines | lines of text before the cut | 0 (show all), 1 to 8 |
| pic | picture style | wash, shapes, stripes, blocks, rings |
| imgH | picture height, px | 48 to 200 |
| scrim | shade under words on a picture, % | 0 to 90 |
| sel | selected card | ring, tint, check, bar, invert |

Defaults when not measured follow the foundations: edge, speed and density are `kit`. Every value rides on a class on the drawing, `cd-<key>-<value>`, so unknown values added through `MORE` can be styled in `more.css` (cards sit in `.cd-card`; parts are `.cd-pic`, `.cd-body`, `.cd-t`, `.cd-x`, `.cd-foot`, `.cd-ls`). They draw as the nearest known option until styled.

States view: At rest, Pointed at, Selected, Loading (placeholder shapes). The live preview lets the person click a card to select it, point at cards, and toggle the loading shapes.

## What other studios and the page get

Nothing is shared. The example page's card and list take their structure from this studio: `--sc-cd-shadow --sc-cd-bg` (edge), `--sc-cd-list-bg --sc-cd-list-shadow --sc-cd-row-bg --sc-cd-row-gap --sc-cd-row-r --sc-cd-row-pad --sc-cd-sep --sc-cd-zebra --sc-cd-rail` (list style), `--sc-cd-lift --sc-cd-hov --sc-cd-hov-bg` (pointer). Material stays Surface's.

## Warnings

Only real problems: white words over pictures that cannot be read against the lightest picture (a shade too light), a whole-card link that also holds buttons (two targets), a product card whose whole card is a link around its Add button, cards that react to a pointer but have nothing to press, and a selected card shown by colour alone (soft).

## Adding choices later (`more.js`)

```js
'cards.layout': [['list2', 'Two-line rows', 'Cards as slim two-line rows in a single column.']],
'cards.edge': [['inset', 'Inset frame', 'A second line drawn inside the card edge.']],
'cards.look': [['gallery', 'Gallery', 'Big pictures, no box, one per line.',
  { set: { anatomy: 'overlay', edge: 'borderless', layout: 'stack', act: 'whole', resp: 'zoom', density: 'roomy' } }]],
```

Style a new value with `.cd-edge-inset .cd-card::after{...}` in `more.css`. Words follow the usual rules: a plain name, one plain sentence, no jargon. Run `studio.mjs check` after every edit.

# Data studio

Build with `--modules data` (or `button,palette,type,surface,spacing,data`). It designs how numbers and records read: a table, a row of stat tiles and a small chart, drawn from the foundations in the session (colours, lettering, corners, row room) with the kit. Tables use the project's own rows as record names. Without Palette, Typography, Surface or Spacing open it falls back to a calm default. Row height starts as "From Spacing" unless `measured` is true.

## What the agent fills in: `PROJECT.data`

```js
data: {
  measured: false,                      // true only when `today` was read from the project's code
  today: { tbl: 'lines', head: 'quiet', fmt: 'short', align: 'right', rowh: 44 },
  drop: [],                             // group ids to hide: table head numbers tiles chart colour rows status axes marks
  columns: ['Report', 'Status', 'Amount', 'Change'],   // four column names; any may be left out
  rows: [['Weekly summary', 'Active', 12430, 4.2]],     // [name, status word, number, change in percent]; names default to PROJECT.context.rows
  unit: '$',                            // '$', '€', '£' go before the number; anything else ('ms', 'GB') goes after it
  series: [3400, 4100, 3800, 5200],     // chart points, or [[this period], [last period]]; 4 to 14 numbers
  labels: ['Jan', 'Feb', 'Mar', 'Apr'], // one name per point
  seriesNames: ['This year', 'Last year'],
  stats: [['Revenue', 48210, 8.4, 60000]],              // up to three tiles: [label, number, change in percent, goal]
  chartTitle: 'Revenue over time'
}
```

Every key is optional; stand-ins are plain and the same every time (no randomness). Read the real columns and numbers from the project's tables and dashboards where there are any. Status words are coloured by meaning: words like failed, error, overdue read as bad; pending, review, draft, trial as warning; anything else as good.

## State keys

| key | meaning | values |
|---|---|---|
| tbl | how rows are drawn | lines, stripes, bare, grid, box, bars, rule, cards |
| head | column heading style | quiet, bold, band, sticky, accent, plain, caps |
| fmt | how numbers are written | full, short, unit, unitshort, cents, spaced |
| fig | digit style | tab, prop, mono, slash, bold |
| align | where numbers line up | right, left, center |
| delta | how a rise or fall is shown | colour, arrow, chip, sign, tint, dot |
| tiles | stat tile style | plain, trend, bar, band, side, ring, open, fill |
| chart | kind of chart | bars, hbars, line, area, steps, dots, lollipop, ring |
| ccol | chart colour | accent, grey, palette, change, mono, ink |
| legend | how series are named | none, key, direct, shape, both |
| rowh | table row height | `'kit'` (from Spacing) or 24 to 72 px |
| status | status in cells | dot, text, pill, outline, icon, plain, dotonly |
| axes | grid lines and axis labels | none, faint, labelled, base, ticks |
| cr | corner rounding of bars and ring ends, px | 0 to 99 (99 is fully round) |
| lw | line thickness, px | 1 to 6 in halves |

Every drawing carries the keys as classes, `dt-<key>-<value>` (for example `dt-tbl-lines`), so a value added later with `MORE` can be styled in `more.css`. An unknown value falls back to the first style of that key.

## What other studios and the page get

Nothing is shared with other studios. The example page ("In a page") gets the number treatment on its list row details (`.sc-rm`) through `--sc-dt-num`, `--sc-dt-align`, `--sc-dt-font` and `--sc-dt-wt`. Badges in the example page belong to the Feedback studio and are left alone.

The proposal lists the table style and header, row height, number format, digits, alignment, rise and fall style, stat tile style, chart kind, colours, axes, corners, line weight and how series are named.

## Warnings

Only real problems: numbers in proportional figures; numeric columns aligned left or centre; rows under 32px on a touch screen (under 24px anywhere); axis labels or column headings in text under 4.5 to 1 against the page; rises and falls shown by colour alone (shaded cell, dot); a status shown only as a dot; two chart series or ring segments told apart by colour alone with no key or labels.

## Adding choices later (`more.js`)

```js
'data.tbl': [['compact', 'Tight lines', 'Lines between rows, packed close.']],   // style it as .dt-tbl-compact
'data.rowh': [[34, 'Ours', '34px, the row height this project uses.']],
'data.look': [['ledger2', 'Report', 'Calm and printed.', { set: { tbl: 'rule', head: 'caps', fmt: 'cents', fig: 'slash', rowh: 44 } }]],
```

Values for `rowh` must be 24 to 72, `cr` 0 to 99, `lw` 1 to 6. Words follow the usual rules: a plain name, one plain sentence, no jargon. Run `studio.mjs check` after every edit.

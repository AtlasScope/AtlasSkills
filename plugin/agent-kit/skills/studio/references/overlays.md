# Overlays studio

Build with `--modules overlays` (or alongside the foundations). It designs everything that appears above the page: dialog, bottom sheet, side drawer, popover, menu and tooltip. Every drawing is a small stage with a faint copy of the project's page underneath (name, headline, rows and the button that opens the overlay), then the backdrop, then the panel. The live preview has a button that opens the chosen overlay with the chosen motion; Escape, a click on the backdrop and any close control close it, with the leaving animation. Colours, fonts, corners, shadow, timing and icons come from the foundations in the session (Palette, Typography, Surface, Spacing, Motion, Icons) and fall back to a calm default.

## What the agent fills in: `PROJECT.overlays`

```js
overlays: {
  measured: true,                      // true only when `today` was read from the project's code
  today: { which: 'dialog', backdrop: 'dim', panel: 'solid', place: 'centre', enter: 'grow', time: 'normal', close: 'cross', footer: 'right', rad: 'medium' },
  drop: [],                            // group ids to hide: which backdrop panel place motion close menu tip rad footer
}
```

When `measured` is false the panel, corners and timing follow Surface and Motion ("From Surface", "From Motion"). The words come from the example-page context (`PROJECT.context`: headline, rows) and the button studio's main label; there are no extra fields. The dialog is a confirmation about the first row, its main action is the main action label.

## State keys

| key | meaning | values |
|---|---|---|
| which | what is shown | dialog, sheet, drawer, popover, menu, tooltip |
| backdrop | behind the panel | dim, blur, tint, vignette, heavy, none |
| panel | material | kit (From Surface), solid, glass, outline, raised, tint |
| place | where it sits | centre, top, bottom, side, full, attached |
| size | width | sm, md, lg |
| enter | arriving and leaving | grow, fade, pop, up, side, drop, none |
| time | duration | kit (From Motion), quick 140, normal 220, calm 340, slow 520 ms |
| close | way to close | cross, text, handle, key, circle, outside |
| menu | menu layout | plain, icons, grouped, grid, cards |
| tip | tooltip look | dark, light, accent, glass, outline |
| arrow | tooltip pointer | yes, no |
| rad | corners | kit (From Surface), square 0, small 6, medium 10, large 18, soft 28 px |
| footer | footer buttons | right, stack, split, single |
| glass, dim, blurpx | glass opacity %, backdrop strength %, blur px | 20 to 95, 10 to 90, 2 to 24 |

Picking a kind sets its natural placement (sheet from the bottom, drawer from the side, popover, menu and tooltip attached). Picking a menu style or a tooltip style switches to that kind. A tooltip has no backdrop, footer, close control or size, so picking one of those on a tooltip switches back to the dialog.

## What other studios and the page get

Nothing is shared and the example page has no overlay part.

## Warnings

A dialog, sheet or drawer with no visible way to close (only Escape or the backdrop); a full-screen panel with only a tap-outside or Esc tag to close; words on a frosted panel that measure under 4.5 to 1 against what shows through; a tooltip as the only place to learn something on touch screens (soft on a computer).

## Adding choices (`more.js`)

Add options to any key as `'overlays.<key>'`, for example `'overlays.panel'`. Every state value is a class on the drawing root, `ov-<key>-<value>` (`ov-panel-paper`, `ov-backdrop-stripes`), so style the new value in `more.css`: the panel is `.ov-panel-paper .ov-pnl`, the backdrop `.ov-backdrop-stripes .ov-scrim`, enter animations steer through `--ov-tx`, `--ov-ty`, `--ov-s0` and `--ov-o0` on `.ov-pnl`. An unknown value draws as the base style until it has CSS.

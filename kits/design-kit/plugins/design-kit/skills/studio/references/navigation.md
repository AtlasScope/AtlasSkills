# Navigation studio

Build with `--modules navigation` (or `button,palette,type,surface,spacing,motion,icons,navigation`). It designs how people find their way around: where the navigation sits (top bar, sidebar, both, bottom tabs for phones, floating bar), the bar and sidebar styles, how the current page is marked, tabs inside a page, labels and icons, the phone menu, the trail and back link, bar height, and the divider or blur behind a sticky bar. It draws a small app frame with the project's name and link names, plus a phone beside it. Clicking an item in the live preview slides the current-page marker with the Motion timing. Everything is drawn with the kit, so it follows Palette, Typography, Surface, Spacing, Motion and Icons when they are open.

## What the agent fills in: `PROJECT.navigation`

```js
navigation: {
  measured: true,                 // true only when `today` was read from the project's code
  today: { struct: 'top', top: 'left', mark: 'line', tabs: 'line', label: 'words', bar: 64, edge: 'line' },
  drop: [],                       // group ids to hide: struct top side mark tabs label phone crumb bar edge
  items: [{ name: 'Overview', icon: 'home', section: 'Workspace' }, 'Docs'],  // the real top-level items; strings are fine
  current: 'Docs',                // name or index of the page shown as current
  sections: ['Workspace', 'Account'], // headings for the grouped sidebar when items carry no section
  crumbs: ['Home'],               // the steps before the current section in the trail
  tabs: ['Overview', 'Activity', 'Settings'],  // real tabs inside a page (up to 5)
  account: 'Sign in',             // the account control's words
}
```

Everything is optional. Without `items` the project's `context.links` are used; without those, stand-ins. Icons are guessed from the names (home, folder, star, bell, user, grid, calendar, chat, settings, image) unless an item gives `icon` (any kit icon name). Measure from the real navigation component: its structure, bar height, how the current link is marked, the tab style.

## State keys

| key | meaning | values |
|---|---|---|
| struct | where the navigation sits | top, side, both, tabs, float |
| top | style of a top bar | left, centre, split, minimal, clear, pill |
| side | style of a sidebar | full, rail, grouped, inset, plain, solid |
| mark | current-page marker | line, pill, side, dot, bold, tint, solid, box |
| tabs | tabs inside a page | line, pill, boxed, segment, folder, plain |
| label | what each item shows | words, both, stacked, icons, current |
| phone | phone menu | drawer, full, sheet, drop, tabbar |
| crumb | trail or back link | none, slash, chevron, short, back, parent |
| bar | bar height | `'kit'` (From Spacing: control height plus 16, 48 to 80) or px, 32 to 96 |
| edge | divider behind a sticky bar | none, line, shadow, blur, blurline |
| blur | blur strength, px | 0 to 40 |

`tabs` and `float` structures are phone layouts; computers show the top bar. `bar` defaults to `'kit'` unless `measured`.

## What other studios and the page get

Nothing is shared. The example page's top bar (`.sc-top`, `.sc-links`, `.sc-brand`) takes the bar height, the top bar layout, the first link marked as the current page, and the edge (line, shadow, sticky blur).

## Warnings

Icons with no words (label icons-only; the slim sidebar rail softly), more than 7 items in one row, touch targets under 44px on a phone (bottom bar height), and the current page shown by colour alone (the tinted background).

## Adding choices later (`more.js`)

Each value becomes a class on the frame, `nv-<key>-<value>` (for example `nv-mark-ribbon`), so CSS in `more.css` can draw it.

```js
'navigation.mark': [['ribbon', 'Ribbon', 'A small ribbon on the corner of the current page.']],
'navigation.tabs': [['underdot', 'Dot under', 'A dot under the open tab.']],
'navigation.look': [['docs', 'Docs site', 'Sidebar with headings and a trail.',
  { set: { struct: 'side', side: 'grouped', mark: 'side', label: 'words', crumb: 'slash', edge: 'none' } }]],
```
Run `studio.mjs check` after every edit.

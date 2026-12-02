# Layout studio

Build with `--modules layout` (or `button,palette,type,spacing,layout`). It designs how a whole page is arranged: the kind of page, the grid, the first screen, how sections are told apart, and what the page does on a phone. Spacing owns sizes (padding, gaps, widths); this studio owns arrangement. It draws real miniature pages (the project's name, headline, text, action, rows and links, in the project's colours, fonts and corners when those studios are in the session) on a computer and on a phone, side by side in the preview, with a switch for Both, Computer or Phone. The header's behaviour (stays, shrinks) can be tried by scrolling inside the drawn page.

## What the agent fills in: `PROJECT.layout`

```js
layout: {
  measured: true,                       // true only when `today` was read from the project's code
  today: { pattern: 'sidebar', cols: 12, gutter: 24, hero: 'split', rhythm: 'lines', phone: 'menu', head: 'stays', foot: 'columns', halign: 'left', maxw: 1120, side: 240, share: 50 },
  drop: [],                             // group ids to hide: pattern grid hero rhythm phone header footer headings width
  words: {                              // optional, the project's own words; stand-ins are used when absent
    nav: ['Overview', 'Projects', 'Reports', 'Settings'],            // sidebar, drawer and tab bar items (up to 5)
    stats: [['Active', '1,284'], ['New today', '46']],               // dashboard numbers as [label, value] (up to 4)
    sections: ['What is inside', 'How it works', 'Ready when you are'], // headings of the three page sections
    footer: ['Docs', 'Pricing', 'Changelog', 'Terms', 'Privacy', 'Contact'], // footer links (up to 6)
  },
}
```

Every key is optional. Measure from the project's page templates: the layout component that wraps pages, the grid or container CSS (columns, gap, max width), how the first screen is built, what the header does on scroll (`position: sticky`, a shrink class), and the media queries that change the page on narrow screens. The headline, body, rows, links, field and main action come from `PROJECT.context` and the button studio, as in every studio.

Without a measurement the grid gutter and content width start as "From Spacing", following the Spacing studio (the calm default when it is not in the session: 12px and 880px). With `measured: true` they start at 24px and 880px.

## State keys

| key | meaning | values |
|---|---|---|
| pattern | kind of page | column, sidebar, aside, split, dashboard, magazine, shell |
| cols | columns of the computer grid (a phone always has 4) | free, or 2 to 24 (offered: 4, 6, 8, 12, 16) |
| gutter | space between blocks | kit (from Spacing), 0 to 64 px |
| hero | arrangement of the first screen (column, sidebar and aside pages) | split, flip, center, over, stack, asym, plain |
| share | share of the width the words take in split and flip | 30 to 70 (%) |
| rhythm | how sections are told apart (column, sidebar and aside pages) | open, lines, bands, cards, alt, full |
| phone | what the page does on a phone | stack, tabs, menu, first, scroll, two, pin, shrink |
| show | which devices the live preview draws | both, computer, phone |
| head | header behaviour (not on split pages) | stays, scrolls, shrinks, float |
| foot | footer (not on split or shell pages) | none, line, columns, big |
| halign | section heading alignment | left, center |
| maxw | widest the content gets | kit (from Spacing), 360 to 1600 px, full |
| side | sidebar width, px (sidebar pages) | 160 to 320 |
| guides | tint the grid columns | off, on |

The computer page is drawn 80em (1280px) wide and the phone 24em (about 390px), at 1em = 16px, then scaled to fit. What a phone does: `first` moves the part that matters most to the top (the side panel, the picture, the sign-up strip, the detail card); `shrink` squeezes the computer page onto the phone with nothing restacked.

## What other studios and the page get

`share('layout')` returns `{ pattern, cols, hero, rhythm, phone, head, align }` (raw choices; `cols` may be `'free'`). The example page ("In a page") reads three custom properties on `.sc-grid` and `.sc-hero`: `--sc-ly-cols` (the grid template for the card and the list, by page kind), `--sc-ly-align` and `--sc-ly-justify` (hero text and action alignment, centred for the centred and over-a-picture heroes) and `--sc-ly-hm` (hero side margins). Below a 560px page the grid becomes one column. Sizes stay with Spacing.

## Warnings

Only real problems: the widest paragraph running past about 80 letters on a line (worked out from the content width, the page kind and the first screen), squeezing the computer page onto a phone (text about 5px tall), and a main action that falls several screens down on a phone because it lives in a side panel or an end-of-page sign-up strip (not when the phone moves it first or pins it).

## Proposal

The notes list the page kind as a page-shell component (with the sidebar width when there is one), the grid (columns on a computer, 4 on a phone, gutter taken from Spacing or fixed, content width), the first screen and section rhythm, the phone behaviour, and the header and footer. Reach choices: the shared page templates, or only the pages shown.

## Adding choices later (`more.js`)

```js
'layout.pattern': [['docs', 'Docs with an outline', 'A sidebar menu and a narrow outline of the page on the right.']],
'layout.cols': [[24, '24 columns', 'Very fine control for dense tools.']],
'layout.phone': [['bottom', 'Bottom sheet menu', 'The menu rises from the bottom of the screen.']],
'layout.look': [['wiki', 'Wiki', 'Sidebar, words only and open space.',
  { set: { pattern: 'sidebar', hero: 'plain', rhythm: 'open', phone: 'menu', head: 'stays', maxw: 880 } }]],
```

A new value is put on the drawing root as `ly-<key>-<value>` (for example `ly-pattern-docs`, `ly-phone-bottom`), so an agent can style it in `more.css` (for example `.ly-pattern-docs .ly-desk { ... }`); until it is styled, an unknown page kind draws as the one centred column, an unknown first screen as words only, and an unknown phone behaviour as everything stacking. Values must sit inside the ranges above. Words follow the usual rules: a plain name, one plain sentence, no jargon. Run `studio.mjs check` after every edit.

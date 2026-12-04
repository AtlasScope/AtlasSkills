# Button studio

Build with `--modules button`. It designs one action: shape, material, colour, words, hover and press, movement,
choosing an option, what happens after pressing. It can follow the foundations in the session (the palette's
accent, the typography's lettering, the surface's corners, the spacing's control size, the motion's timing, the icon
style): each is a plain "From Surface" choice that follows until the person picks the button's own value.

## What the agent fills in (top level of `PROJECT`)

- `id`: a steady id such as `acme/checkout-button`. `name`: the project. `noun`: what the button is called ("install button").
- `measured`: true when `today` holds found values. The first look is then "Today", and today's choice comes first in every list with a Today tag.
- `brand`: `[plain name, oklch hue, chroma, lightness]` of today's button colour, converted from hex.
- `column`: width in px of the content column the button sits in on a computer. `pageBg`, `font`, `fontCss`: the page background, the button's font stack, and optional `@font-face` or `@import` CSS so that font loads. A font file copied into the studio folder is served beside the page.
- `labels`: today's wording first, then 4 to 6 real alternatives in the product's voice, each `['text', 'why it fits']`. `subs`: optional second lines.
- `action`: `done` (the word after pressing), `copy` (text the preview copies, only if the real button copies), `nextLine`, `nextSteps`, `cta`.
- `choices`: when the button carries a choice (agent, plan, workspace): `noun` and `items` as `[name, colour, letter, description]`. With no items those parts drop out. `secondary`: quieter actions beside it.
- `system`: how the project builds this today, as plain sentences. `today`: found values keyed as below. `sources`: per key, how it was found: bare keys for the button (`h`), `<studio>.<key>` for the others (`inputs.height`).
- `dropSteps`: group ids that make no sense here (`motion`, `split`, `confirm`, `menu`). Decide them from the project: a button that carries no choice has no `split` or `menu`; one with no after-press flow has no `confirm`.
- `context`: the project's own words for the example page: `eyebrow`, `headline`, `body`, `links`, `secondary`, `field`, `placeholder`, `hint`, `rows` as `[title, detail, tag]`, `code`. Reproduce the real surroundings: `layout:'hero'` draws a landing page's single centred column (headline, `body` as its one line, the action, `note` under it, `secondary` as a link, `foot` as the small links); `bg` names a stage background added with `MORE.bg` and its CSS (embed pictures as data URLs). `real:false` keeps the label that says it is a representative page. Nothing private.
- A found value with no matching choice: add it to `more.js` with `{setup:true}` and its CSS, and set `today` to it.

`today` keys that are not listed below are ignored, and a value that is not a choice becomes a "Today" choice. Check that the first look reproduces the real design. Text the real button copies is never shown unless the project already shows it.

## Keys for `today`

`shape` pill, squircle, soft, sharp, blob, leaf, circle · `h` px · `rr` corner px (soft) · `pad` side space as a share of height (.2 to .9) · `width` hug, fill · `material` solid, satin, glass, outline, tint, ink, gborder, chrome, gel, slab, neo, neon, pastel, brutal, bevel, holo, mesh, frost, smoked, dashed · `depth` 0 to 100 · `gloss` 0 to 1 · `rim` 0 to 1 · `blur`, `fa`, `tint` (glass) · `swatch` a colour's name as the page shows it; leave it out, with `H`, `C`, `L`, and today's colour is `brand` · `cmode` solid, duo, rainbow · `H2` · `tc` auto, dark, white · `idle` none, sheen, breathe, orbit, prism, aurora, bob, sonar, shimmer, dot, sparkle, smoke, blob, beat, scan, caustic, wave, bubbles, underglow, march, glare, jelly, sway, flicker, pan · `idle2` none, sparkle, scan, bubbles, glare, edge · `iconfx` none, nudge, bounce, pulse, spin · `spd` · `entrance` none, fade, up, scale, blur, spring · `hover` none, lift, rise, scale, glow, brighten, spot, shine, tilt, magnet, invert, wobble, nudge, ring · `press` sink, squish, bounce, flash, 3d, ring, ripple, hold · `focus` blue, accent, white, glow · `label` · `sub` · `font` project, ui, round, mono, serif · `case` normal, upper · `wt` 500, 600, 700 · `fs` word size as a multiple, 0.85 to 1.35 (1 is the size the height gives; never pixels) · `trk` em · `icon` download, arrow, copy, sparkle, plus, bolt, terminal, box, cloud, none · `iconpos` left, right · `tile` none, tile · `isz` · `split` none, menu, inline, agent, switch, pair, segmented, dock, stack, logos, expand · `agent` index · `nagents` · `gap` · `divider` gap, line, none · `confirm` swap, burst, progress, spin, link, morph, page, sheet, toast, banner · `dur` s · `showagents` · `next` none, line, steps · `menuStyle` glass, solid, sheet, grid, pills, command · `mdens` compact, regular, roomy · `mw` · `menuR` · `micons`, `msubs`, `mkeys` · `manim` pop, slide, fade · `mhi` tint, solid, outline

## Adding button choices (`more.js`, `more.css`)

Keys are bare (`material`) or `button.material`. A choice that needs CSS gets its class in `more.css`: material
`.m-NAME`, main movement `.i-NAME` (its `.fx` child is a clipped layer), light layer `.l-NAME`, hover `.h-NAME:hover`
(inside `@media (hover:hover)`), press `.p-NAME:active` (use `!important` on transform), icon movement `.if-NAME`,
entrance `.e-NAME`, shape `.sh-NAME` (or `set:{rr:...}`), keyboard outline `.f-NAME`, background
`.device[data-bg=NAME]` (listed in `MORE.bg`), list style `.menu.NAME`, menu density `.d-NAME`, highlight `.hi-NAME`,
menu arrival `.ma-NAME`, colour mode `.cm-NAME`.

- Animate whole-button movement with `translate`, `scale` or `rotate`, not `transform`. Use the engine's variables (`--ac`, `--ach`, `--acl`, `--h`, `--r`, `--spd`, `--dp`, `--on`) so colour, size and speed follow the picks.
- An added class must not set `transition` on the button itself; it replaces the built-in fades. `check` flags it.
- Spinning edges and sweeping light turn a registered angle, `--a`; an added effect can use `from var(--a)` with `animation: spin ...`.
- An icon needs `<symbol id="i-NAME" viewBox="0 0 24 24">` in `more.svg`. A new after-press flow or layout needs a function in `MORE_JS.confirm[NAME]` or `MORE_JS.split[NAME]`.
- A new category for the button draws on a layer the materials leave free (the button's `.fx` box-shadow is free), for example `.x-rimLight-top .pv .fx{...}`.

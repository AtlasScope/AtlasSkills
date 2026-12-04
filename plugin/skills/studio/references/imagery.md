# Imagery studio

Build with `--modules imagery` (or `palette,type,surface,imagery`). It designs the mood around the content: the atmosphere behind the words, the treatment and frame of pictures, their shape, what stands in for them, words laid on pictures, decoration and movement. It draws a hero (the project's eyebrow, headline, body and main action) over the atmosphere, plus a row of three picture frames. Everything is CSS gradients, small inline SVG and feTurbulence grain, coloured from the kit's accent and page colours. No images are loaded. Its first frame choice, "From Surface", follows the Surface studio's corner radius.

## What the agent fills in: `PROJECT.imagery`

```js
imagery: {
  measured: true,                 // true only when `today` was read from the project's code
  today: { atmos: 'soft', treat: 'natural', frame: 'round', ratio: 'classic', subject: 'hills', accents: 'none', words: 'shade', motion: 'none', tone: 'match', grain: 10, vivid: 50 },
  drop: [],                       // group ids to hide: atmos treat frame ratio subject accents words tone motion
  captions: [['Spring launch', 'Photographed in March'], ['Studio tour', 'Four minutes']],  // words laid on the three pictures
}
```

Every key is optional. Hero words come from `PROJECT.context` (eyebrow, headline, body, secondary) and the button label. Picture captions come from `captions`, else the first rows of `PROJECT.context.rows`, else stand-ins. Measure from the project's page background (gradients, noise, patterns), its image components (radius, aspect-ratio, filters, overlays on captions) and any decorative shapes. With `measured` false the frame default is "From Surface".

## State keys

| key | meaning | values |
|---|---|---|
| atmos | page atmosphere | flat, soft, mesh, aurora, spot, dots, lines, grain, night |
| treat | picture treatment | natural, duotone, mono, wash, contrast |
| frame | corners and frame | kit (From Surface), sharp, round, circle, thin, print, tilt |
| ratio | picture shape | wide, classic, square, tall, pano |
| subject | stand-in pictures | shapes, hills, blobs, tiles, object |
| accents | decoration | glow, float, rings, none |
| words | words on a picture | shade, blur, band, none |
| motion | movement | none, drift, breathe, sweep |
| tone | picture brightness | match, light, mid, dark |
| grain | film grain over the atmosphere, % | 0 to 100 |
| vivid | colour strength of the atmosphere, % | 0 to 100 |

Unknown values still draw: each is a class (`im-at-x`, `im-tr-x`, `im-fr-x`, `im-rt-x`, `im-sb-x`, `im-ac-x`, `im-wd-x`, `im-mv-x`, `im-tn-x`) that falls back to the plain look and can be styled in `more.css`. A circle crop is always square. Panorama shows one picture.

## What other studios and the page get

Nothing is shared. The example page reads `--sc-im-bg` and `--sc-im-size`: a quieter version of the atmosphere, painted only behind the scene's own content as `.scene[data-mods~="imagery"]` (deep night becomes faint stars on the page's own colour).

The proposal describes each choice in words a builder can apply (layers, grain overlay, aspect ratio, caption backing, reduced motion). Reach choices: shared backgrounds and picture styles, or only the pages shown.

## Warnings

Only real problems: words over the atmosphere reaching under 4.5 to 1 against its strongest patch of colour (estimated from the accent, page and text colours); captions with no backing on pictures; the wide sweep, which moves light across the whole page.

## Adding choices later (`more.js`)

```js
'imagery.atmos': [['sunrise', 'Sunrise', 'Warm light rising from the bottom edge.']],
'imagery.frame': [['stamp', 'Stamp edge', 'Pictures with a scalloped edge, like a postage stamp.']],
'imagery.look': [['calm', 'Calm editorial', 'Paper grain, black and white pictures in thin frames.',
  { set: { atmos: 'grain', treat: 'mono', frame: 'thin', ratio: 'classic', subject: 'object', accents: 'none', words: 'band', tone: 'light', grain: 50, vivid: 30 } }]],
```

Style a new atmosphere with `.im-at-sunrise .im-sky{background-image:...}` (the sky layer is inset beyond the page edge so it can move; the inline atmosphere of an unknown value is empty). Words follow the usual rules: a plain name, one plain sentence, no jargon. Run `studio.mjs check` after every edit.

# Inputs studio

Build with `--modules inputs` (or `button,palette,type,surface,spacing,inputs`). It designs how people type things in: field style, where the label goes, corners and height, what focus looks like, how help and errors read, and how a form is laid out. It draws real fields with the project's own field label, placeholder and hint (`PROJECT.context`: `field`, `placeholder`, `hint`; the main action label comes from the button studio or `PROJECT.labels`), inside a small real form: a name, the project's field, a select and a text area, then the main action. The live preview is a working form: focus a field, leave a required one empty and click away, press the main action.

Everything is drawn with the kit, so colours, fonts, line, shadow, corners, control height, timing and icons follow Palette, Typography, Surface, Spacing, Motion and Icons when those are in the session, and fall back to a calm default when not. Corners and height start as "From Surface" and "From Spacing" unless the project is measured.

## What the agent fills in: `PROJECT.inputs`

```js
inputs: {
  measured: true,                       // true only when `today` was read from the project's code
  today: { style: 'outlined', label: 'above', corners: 6, height: 40, focus: 'ring', help: 'below', layout: 'one',
           inside: 'none', count: 'off', when: 'leave', mark: 'star', bw: 1, ea: 100, fgap: 16 },
  words: { name: 'Full name', namePlaceholder: 'Alex Morgan', nameValue: 'Alex Morgan',
           topic: 'Topic', topics: ['General question', 'Billing', 'Something is broken'],
           message: 'Message', messagePlaceholder: 'Tell us a little more', messageValue: 'A short note.',
           error: 'Add your {field} to continue.', invalid: 'That does not look right. Try {example}.',
           sections: ['About you', 'Your message'] },
  drop: [],                             // group ids to hide: style shape label focus help layout inside count when mark
}
```

Every key is optional. Measure `today` from the project's input, select and textarea styles: the border and fill (style), where its label sits, corner radius and height in px, the focus style, how errors are written, and whether it shows a count. `words` gives the form its real labels; stand-ins are used where it is silent (the project's own field comes from `PROJECT.context.field`). With `measured` false, corners and height default to `'kit'`.

## State keys

| key | meaning | values |
|---|---|---|
| style | how a field is drawn at rest | outlined, filled, line, sunken, card, pill, borderless, tinted |
| label | where the label goes | above, floating, beside, caps, none (placeholder only, warned) |
| corners | field corner radius | `'kit'` (follows Surface) or px 0 to 999 |
| height | field height | `'kit'` (follows Spacing) or px 24 to 80 |
| focus | focus look | ring, glow, thick, grow, tint, line |
| help | how an error is shown | below, icon, box, quiet, colour (colour only, warned) |
| layout | form layout | one, two, grouped, side (label column), row |
| inside | marks inside the field | none, lead, clear, both, status |
| count | character count | off, on |
| when | when errors appear in the live form | typing, leave, send |
| mark | required or optional marking | star, optional, dot, none |
| bw | line thickness, px | 0.5 to 4 in halves |
| ea | line strength, percent of the control-border colour | 20 to 100 |
| fgap | space between fields, px | 4 to 48 |

Pill style always has fully rounded ends. A label column layout puts labels beside the fields; a one-line layout puts the button beside a single field.

## What other studios and the page get

Nothing is shared. `scene()` sets `--sc-in-bg --sc-in-sh --sc-in-r --sc-in-h --sc-in-px --sc-in-lt --sc-in-ls --sc-in-lfs`, which restyle the example page's `.sc-field` (and the case and size of `.sc-label`). `.sc-hint` is left as it is.

## Warnings

Only real problems: no label (placeholder only); the field edge under 3 to 1 against the page (softly for styles that have no line at all); an error shown by colour alone; error text under 4.5 to 1; fields under 44px on a phone.

## Adding choices later (`more.js`)

```js
'inputs.style': [['dashed', 'Dashed outline', 'A dashed line round an empty field.']],
'inputs.focus': [['underline', 'Bold underline', 'A thick brand line under the field.']],
'inputs.look': [['docs', 'Docs form', 'Plain and narrow.', { set: { style: 'filled', label: 'above', corners: 6, height: 40, focus: 'ring' } }]],
```

Unknown values draw as outlined fields with the usual focus; they also sit on a class (`in-style-dashed`, `in-focus-underline`, `in-help-...`, `in-label-...`, `in-layout-...`) on the drawing root, so CSS in `more.css` can style them, for example `.in-style-dashed .in-box{--in-ew:0px;--in-sh1:none;outline:1.5px dashed var(--in-line);outline-offset:-1.5px}`. The field box is `.in-box`; its line is `--in-line` (width `--in-ew`), its fill `--in-bg`. Run `studio.mjs check` after every edit.

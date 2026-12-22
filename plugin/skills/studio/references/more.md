# Requests from the page

Read this when `wait` hands you `MORE:` or `MODULE:`. Edit only the session's small files (`more.js`, `more.css`,
`more.svg`, `project.js`); never `index.html`, which is assembled from them.

## MORE: more choices

```text
MORE: {"id":"r1","module":"button","step":"material","stepName":"Material","control":"material","controlName":"Material","wish":"brushed metal, like a laptop","intent":"","current":"satin","existing":["solid","satin",...],"pinned":["A · Clear glass"]}
```

`control` is null when the request is about a whole group; `step` is `looks` when it is about finished looks.
`intent` is `more` (the one-click offer under a set of options: 2 to 4 clearly new ones that suit the project),
`like` (more in the spirit of the current one), `different` (unlike everything there) or `what` (what else could
change: add a new category, below). Run `state` only if you need the other picks.

Add 2 to 4 choices that fit, look clearly different from everything in `existing` and from each other, and work with
the current picks. In `more.js`:

- `key: [[value, 'Plain name', 'One short plain sentence.', {optional}], ...]`. Button keys are bare (`material`) or `button.material`; the others are `<studio>.<key>`, such as `palette.<key>` or `motion.<key>`. That studio's reference says what can be added and which CSS each needs (the button's is `references/button.md`).
- For a supplied Envision page, `'page.look': [['linen', 'Linen', 'Quieter accents and softer corners.', {set:{accent:'#40594c',radius:18}}]]` adds a visual option drawn with the complete page. Choose unique IDs and only keys declared in `PROJECT.page.fields`. Use hex colours and pixel counts as numbers for dimensions. Leave the words alone unless the user requested new copy. If `more.js` is absent, start it with `const MORE={};` and put the entry inside the braces. Preserve existing choices. Refresh that session after checking it and tell an offline user to reload the page.
- Colours: `swatch: [['Name', hue, chroma, lightness, 'Sentence.']]`. A whole look: `look: [['id', 'Name', 'Sentence.', {set:{...}}]]` (`palette.look` for the palette). Backgrounds: `bg: [['NAME','Name','Sentence.']]`.
- Optional: `set:{key:value}` brings other values with it; `onlyWith:{material:['glass']}` hides it where it would not show; `setup:true` for project values that are not new.
- Every name is plain and every sentence short. No design jargon in anything the user reads.

Then run `check` and start `wait` again. Saving is enough: the page reloads, keeps every pick, pin and undo step,
opens where the new choices are and marks them with a green dot. Look at them in the browser before saying they are
there. A request pasted from the page is the same as one from `wait`; if `wait` later hands over one you already
handled, skip it.

## A new kind of choice (`intent: what`, or nothing existing covers it)

Add a whole category in `MORE.dims`, not another value of an old key. Pick one that is absent and would visibly
matter (directional rim light, optical icon alignment, a texture), not a rename of something there.

```js
dims:[{ id:'rimLight', module:'button', t:'Rim light', sec:'Appearance', after:'material',
  why:'Which edge catches the light.',
  options:[['none','No rim','No extra light on the edge.'], ['top','From above','A bright rim along the top edge.']],
  default:'none',
  ranges:[{ k:'rimK', label:'Rim brightness', min:0.2, max:1, step:0.05, default:0.6, hint:'Faint at the left, bright at the right.' }] }]
```

- `id` and each slider's `k`: letters and digits, starting with a small letter, not already used. They are saved keys: never rename them once picked. Values: small letters, digits and hyphens. 2 to 16 options; `after` is the category it sits after.
- Every drawing of that studio gets the class `x-<id>-<value>` on a wrapper and `--x-<k>` for each slider. Style them in `more.css` with descendant selectors. Draw on a layer nothing else sets, such as the drawing's `::after`: adding to a `box-shadow` a material may set to `none` makes the whole rule invalid. The choice that changes nothing may go without CSS.
- `check` and the server apply the same rules as the page. A definition that breaks one is never served: the page keeps the last good version and you get `PAGE ERROR` with the reason.
- The proposal marks the category as added in this session, so the build carries the look into the project's own styles.

A new *studio* is a change to the skill (`src/`), not to a session. Say so and offer it.

## MODULE: another studio

Read the project for it and that studio's reference, run `studio.mjs add <dir> <name>` (it adds the studio's keys to
`project.js`), fill them, run `check`, start `wait` again. The page reloads on its own and keeps every pick.

## PAGE ERROR

Your last edit broke the page, or the page hit an error; the page keeps showing the last working version. The message
names the file. Fix it, run `check`, start `wait` again.

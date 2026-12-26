# Changing the skill itself

A session's page is compiled from `src/` each time it is assembled: the shared shell plus only the studios named in
the session's `studio.json`. Nothing is prebuilt. After editing `src/`, run `node --test tests/*.test.mjs` and `refresh` on any
open studio.

- `src/studio/`: the shell every studio shares. `core.js` opens with the contract a studio module meets. `glyphs.js` is the small icon set. `kit.js` and `kit.css` are what component studios draw with: the foundations resolved into colours, fonts, corners, room, timing, icons and the project's words, with calm stand-ins when a foundation is not in the session. `controls.js`, `state.js` (picks, history, pins, saving), `scene.js` and `scene.css` (the example page), `frame.js` (the stage and its views), `panel.js` (navigator, tiles, Looks, Review, the proposal), `connection.js`, `events.js`, `boot.js`, `colour.mjs` (the colour maths and the role model; `tests/studio.test.mjs` pins its answers to fixed values).
- `src/<name>/`: one studio. `files.json` names its CSS and JS and its place in the studio picker; nothing else needs to know it exists. Studios reach each other only through `STUDIO.has(id)`, so any one of them runs alone. A new studio is a new folder that meets the contract: a representative drawing, finished looks, the few decisions that matter, plain names, real warnings, and a `references/<name>.md`.
- `src/project.js` is the `project.js` template; `new` and `add` keep only the keys the session's studios read (`scripts/lib/session.mjs`).
- `scripts/lib/session.mjs` (session files, assembly, splitting old one-file studios), `server.mjs` (loopback only, keyed, last good page kept), `check.mjs`, `build.mjs` (also the claude.ai copy).

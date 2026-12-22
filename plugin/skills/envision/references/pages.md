# Working pages

Use a fresh local folder in the project's ignored preview area. Give each direction a short, unique lowercase ID made of letters, digits and hyphens. Save each complete document as `<id>.html` and write `envision.json` beside them.

```json
{
  "project": "Clay room",
  "recommended": "together",
  "directions": [
    {"id":"together", "name":"Group first", "idea":"See which sessions fit your party.", "tradeoff":"Finding a specific date takes longer."},
    {"id":"calendar", "name":"Date first", "idea":"Find an open Saturday at a glance.", "tradeoff":"You may have to change dates for a larger group."}
  ]
}
```

Write original pages for this project. Use one to three directions per comparison. For larger requests, split into related comparisons and link each. Keep names short, explain the benefit and cost of each, and recommend one by ID.

## Make each document portable

Use a complete UTF-8 document with a doctype, `<html>`, an explicit `<head>`, viewport, title and body. Include the CSS, artwork and classic inline JavaScript. Inline SVG, embedded image data and local state in memory work offline. No external files, network calls, imports, navigation, storage, tracking, secrets or live submissions. Use only trusted, locally authored pages. Do not feed downloaded or third-party HTML to the tool. The preview runs in an isolated frame. Saved HTML runs on its own.

Declare the adjustments someone would actually want in this design. Give each direction meaningful visual choices. Mark its important colours and dimensions, plus words where useful. Use names the user will understand. A value should make a visible difference at each relevant screen size. Keep a responsive rule connected to its variable, even at small widths. Studio reads literal values without rewriting the rest. For example, a page could contain these parts.

```html
<style>
  :root { --studio-accent: #934324; --studio-card-gap: 18px; }
  h1 { color: var(--studio-accent) }
  .classes { display: grid; gap: var(--studio-card-gap) }
</style>
<h1 data-studio="headline">Bring your friends</h1>
```

Use unique names across colors, dimensions and words. Define each CSS property once on `:root` using six-digit hex or whole pixels, then use it with `var()`. Keep layout limits responsive. Use double-quoted `data-studio` on a text-only heading, span, button or paragraph with a single literal line, up to 400 characters. Use a nested span around just the editable words if needed. Leave dynamic labels, HTML entities, scripts, icons and markup outside those fields. Test adjustments in context.

## Build and reopen

Run `node <skill>/scripts/envision.mjs build <folder>` with Node 18 or newer. Share `index.html` and keep the folder together. The gallery works offline. When Studio is installed alongside Envision, each direction opens its own Studio session. A standalone copy without Studio still compares the pages. Say when editing is unavailable. If Node is unavailable, share the authored pages directly and say what remains unavailable.

The gallery always shows the originals. **Edit in Studio** opens the selected document in Studio's **Looks**. Click a complete look, then **Adjust** to select colours, sizes or words. Check the original and at least one alternative on the actual page. For ideas that suit this design better than the defaults, add `page.look` entries using Studio's `references/more.md`. **Compare** shows the baseline and edits. **Save page as HTML** exports the complete working page. For further editing, save settings from **Review** and open them in the same revision. Browser storage is local to that browser and address. For live chat, use the printed Studio folder with `node <studio>/scripts/studio.mjs open <session>` and follow Studio's session instructions. Transfer offline changes with saved settings or the exported page before switching addresses.

For changes beyond those controls, start from the current export in a fresh comparison, retaining earlier files. Rebuilding after a source change creates a new Studio revision. A proposal identifies the original direction and revision. Match it against the correct session's `project.js` before applying anything. Never silently substitute the latest draft or flatten a page into a preset.

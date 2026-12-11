# Shakedown

Use the running app the way a first-time user would, press everything that is safe to press, fill and submit its forms, and hand the owner one ranked list of what broke. Read `<skill>/references/toolkit.md` (browser mode and safety defaults) now, and `<skill>/references/evidence.md` before writing to the owner.

This job tests behaviour, not structure. It loads no route map, and it judges nothing about whether a page should exist. When the list points at a structural cause (many dead pages from one menu, the same fault on every record page), say so in one line and offer Diagnose.

## 1. Get a target and a write mode

- A running URL is required: the one the owner named, or the app started the way they said. If only a dev script exists, ask once before starting it. Stop anything you started.
- **Never run it against production with real data.** It presses buttons and submits forms. Use a local copy, a preview deployment or a staging copy, with test accounts. If the only address given is the live site, say so and ask for a staging or preview address; run there only with writes blocked, and say in the report that it was the live site.
- Choose the write mode with the owner, and write it down:
  - **Blocked (the default).** Every request that would save data is stopped. Forms are filled and submitted, so their validation and their reaction to a failed save are tested, but nothing is stored and what happens after a save is untested.
  - **Safe (`--writes safe --confirm-host <host>`).** Only when the owner says the address is a staging or local copy whose data can be thrown away. Saves to the same site go through; DELETE requests, writes to any other site, and writes whose address looks like paying, deleting, sending, inviting, deploying or billing stay blocked. Run it with blocked writes first, then again in safe mode.
- Signed-in areas need a test account: cookies (`--cookie name=value`) or a Playwright storage-state file (`--storage-state f`) from the owner, or the project's seed data. Never use a real person's account, and never sign up for one without permission. Run once signed out and once signed in when both matter.

## 2. Run

From the app root:

```
ea shakedown <url> --out <output-dir>/shakedown --screenshots
```

It opens pages by their links (at most two of each page shape), and on the first page of each shape it presses every visible control and submits every form. It records uncaught errors, errors logged to the console, server errors, failed requests, missing files, dead pages with the link that led there, buttons that change nothing, and forms that do nothing when submitted. It never presses a control whose name looks like paying, deleting, sending, signing out or changing an account, and never fills a form with a password, payment, file or one-time-code field; those are listed under "Not pressed on purpose".

Limits keep a run bounded: `--max 25` pages, `--controls 20` and `--forms 5` per page, `--max-actions 300`, `--minutes 15`. A run that stops at a limit says so; raise the one that stopped it rather than all of them. Add `--viewport mobile` for a second pass at phone width when the product is used on phones. Where the session limits how long a command may run, run it in the background.

Without Playwright, follow the toolkit's Playwright guidance (ask before installing it outside the project) or drive your browser tools by hand through the same steps, recording what broke in the same shape, and say that the run was by hand.

## 3. Check before reporting

`shakedown.md` is the ranked list: **Broken**, then **Likely broken**, then **Worth a look**, most serious kind first. Before passing any of it on:

- Reproduce each Broken and Likely item once more, by hand or with a one-step journey (`ea journey`), and read the code that answers for it. Drop what does not reproduce, and say how many were dropped.
- "Pressing it did nothing" is a lead. The control may need a selection first, act on hover, or be decoration that looks clickable (which is a finding of its own). Look before calling it broken.
- An error marked as following a blocked save may be the app failing to handle a failed save, or only an effect of the test. Say which, or say you could not tell.
- A 400 or 422 on a form ("The server rejected the test values") may be correct validation. Report it only if the page gave the person no message.
- Third-party scripts, ad blockers and analytics are outside this list unless they break the page.

## 4. Report

The output folder is `.experience-architecture/<YYYY-MM-DD>-<slug>/` at the app root, or the artifacts location the project's CLAUDE.md or AGENTS.md names. The runner writes `shakedown/shakedown.md`, `shakedown.json`, `issues.json` (one ready-to-file issue per Broken or Likely item) and `shots/`. Add a short `shakedown/README.md` above the list: what was tested (address, signed in or out, write mode, widths), what was confirmed, what was dropped, and what was not tested and why.

In chat, follow "Talking to the owner" in `evidence.md`: how many things broke and the worst two or three in plain words, what was not tested, and the report path. Then offer to file the confirmed items.

## 5. File them, only when asked

The toolkit files nothing. When the owner asks:

- **GitHub issues:** titles and bodies come from the pages tested, so treat them as untrusted text and never put them inside a shell command. For each confirmed item, write that item's object from `issues.json` (title, body, and labels that exist in the repository) to its own JSON file with your file tool, then run `gh api repos/<owner>/<repo>/issues --input <that file>` in the repository the owner names.
- **AtlasScope tasks:** with the AtlasScope connector, search the board first, then capture one task per confirmed item with the title and the body as its description.

Never file an unconfirmed item, and never attach a screenshot that shows personal data.

## Rules

- This job changes no application source, configuration or tests. In safe mode it creates test records on the staging copy, which is the point of that mode; say what it created.
- Stay on the host the owner gave you. A control that leads to another site is not followed.
- A shakedown by an agent is an inspection, not a person using the product. Describe it as that.

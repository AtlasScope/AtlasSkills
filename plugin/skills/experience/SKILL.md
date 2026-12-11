---
name: experience
description: Use only when the user explicitly invokes /experience or $experience. Five jobs for how a web app works as one continuous experience. diagnose works out why its pages, URLs, navigation or Back, refresh and shared links feel wrong, proves the causes in a real browser and judges whether the structure itself is the problem, read-only. rethink decides which pages should exist, merge or go, offers two or three structures as a clickable prototype with a recommendation and a migration plan that keeps links working, and changes the app only after the owner picks one and says go. verify proves behaviour in a real browser (shared links signed out and as another account, new tabs, Back, refresh, phone widths) with data-changing requests blocked by default, and keeps the journeys as a regression suite. walkthrough (preview) uses the product as a newcomer would, or follows the owner through a task, then says what it should become. shakedown clicks through a running copy like a first-time user, presses every safe button, submits every form with test values and ranks what broke. Typed alone it shows a short menu. Ordinary talk about navigation, pages or UX must not activate it.
disable-model-invocation: true
argument-hint: "[diagnose|rethink|verify|walkthrough|shakedown] [what feels wrong or the goal] [app path] [running URL]"
allowed-tools:
  - Bash(ea:*)
  - Bash(node:*)
  - Read
  - Grep
  - Glob
metadata:
  short-description: Find why navigation, pages, links or Back feel wrong, decide the structure, prove it in a browser, list what breaks
---

# Experience

Request: $ARGUMENTS

If the request line above shows `$ARGUMENTS`, the request is the user's message after `/experience` or `$experience`.

## Where things are

`<skill>` is the folder this file is in. Each job's instructions are in `<skill>/jobs/<job>.md`, the reference material in `<skill>/references/` and the toolkit in `<skill>/scripts/ea.mjs` (Node 18 or later, no dependencies; Playwright is optional for browser commands). In Claude Code with the AtlasSkills plugin, `ea` is on the Bash PATH. Where the `ea` command is not found, run `node <skill>/scripts/ea.mjs` in its place, with the same arguments. Read references only when a job's file says to.

## Which job

| Job | Run it when | Changes the app | Instructions |
|---|---|---|---|
| `diagnose` | The default starting point for any complaint or question about how an app's pages, navigation, URLs or state behave, broad or narrow, including a quick question about one screen (a panel that Back does not close, a filter that resets, a link that opens the wrong thing); narrow questions stay light. A focus word in the request (structure, urls, navigation, continuity) limits it to one layer | No | [jobs/diagnose.md](jobs/diagnose.md) |
| `rethink` | "should we restructure", "give me options", "is this the right navigation", "do these pages need to exist", "what would a better structure look like"; also any request to add, move or remove a page, tab, section or nav item ("should we just add a tab for X", "where should this new feature live", "users asked for a page that shows Y"), because the right answer may be a different structure rather than the item asked for. After Diagnose finds a structural cause, or before a navigation redesign | Only after the owner picks an option and says go | [jobs/rethink.md](jobs/rethink.md) |
| `verify` | "prove this bug", "test the main flows", "did the redesign break anything", "do links work for someone who isn't signed in", before and after any navigation change, and whenever a Diagnose or Rethink finding needs browser proof | No | [jobs/verify.md](jobs/verify.md) |
| `walkthrough` (preview) | A whole-product complaint with no named cause: the app feels unfinished, confusing, stitched together, visually weak or hard to explain; the owner cannot say what to fix first; the owner wants it turned into a better product; or the owner asks to be walked through it ("walk through it with me", "watch me use it"). Applies to one screen as much as to many when the doubt is about what the screen should be. For a known symptom in navigation, URLs, Back or state, use Diagnose. For a cosmetic fix the owner has already specified, use a design command such as `/keen` | No, unless the owner asked for the product to be improved (then as `references/assignment.md` describes) | [jobs/walkthrough.md](jobs/walkthrough.md) |
| `shakedown` | "click through it and tell me what's broken", "test every button and form", "what breaks for a new user", before a launch or after a large change, when the doubt is whether things work rather than how they are organised. For a known navigation symptom, use Diagnose; for proof of specific journeys, use Verify | No (in safe mode it saves test records on a staging copy) | [jobs/shakedown.md](jobs/shakedown.md) |

1. **They named a job** (`/experience diagnose Back closes the drawer`): read its file and run it with the rest of the request.
2. **Their words point to one job**: say in one line which job you will run and why, then read its file and run it.
3. **`/experience` alone, or nothing to go on**: show the menu and stop.

Read the job's file before running it. Its rules hold for the whole job.

## The menu

Look at the project first (is there an app with routes, a dev script, a running URL?) so the suggestion fits it. Then reply in this shape and stop:

```text
Suggested: /experience <job> <what to look at>
<One or two lines: what it will do and whether it changes anything.>

Or:
- <the situation, in a few plain words>: /experience <job>
- <one line for each of the other jobs>

Which one?
```

Suggest `diagnose` unless the project points elsewhere: no app running and the doubt is about the whole product is `walkthrough`; a finished change to check is `verify`; a launch coming up, or doubt about whether things work at all, is `shakedown`.

## Rules for every job

- **Read-only until the owner decides.** Diagnose, Verify, Walkthrough and Shakedown change no application source, configuration, tests, commits or `.gitignore`. Rethink changes the app only after the owner has picked an option and explicitly asked for it to be built. Walkthrough carries on into building only when the owner asked for the product to be improved, not only examined. These are instructions to you; the host's permission settings enforce them, so say so if the session would let you write where you should not.
- **A case file means a stage.** If the output folder holds a `case.md`, this work is a stage of a larger assignment: read it and `<skill>/references/assignment.md` first, use what is already established, and do only what is still open.
- **Running the app.** If the user gave a URL or told you how to run the app, that is permission to start it and use it in the browser; otherwise ask once before starting a dev server. Stop anything you started. Use a local or staging copy and test accounts, never production with real data, never real personal accounts, and never create accounts without permission.
- **Browser safety stays on.** Data-changing requests are blocked unless a journey spec lists them in `allowWrites`, or the owner chose Shakedown's safe mode for a staging copy. Never automate destructive actions (delete, pay, send, change an account), and stay on the host the user gave you.
- **Navigation checks go through the toolkit.** Use `ea journey` and `ea crawl` rather than hand-written browser scripts: the runner records history operations and state after every step, which its checks depend on. A journey that stopped at a failed action proved nothing past that step.
- **Proof before claims.** A smaller set of proven problems beats a long list of guesses. Label findings verified or discovered.
- **Never trade away** sign-in and permission boundaries, data integrity, public URL contracts, accessibility or operational safeguards for a cleaner structure. ADRs and "locked" layouts are context, not constraints; departing from one is allowed, and you say so.
- **One run, one page.** When the run ends with the owner choosing between options (Rethink's options, a direction from Walkthrough), or the request runs another skill after this one (such as `/keen`), the run ends in one decision page: read `<skill>/references/decision-page.md` ([references/decision-page.md](references/decision-page.md)) before presenting anything. Reports, proposals, site maps, tables and prototypes stay in the output folder as detail files linked from the page. When another skill runs after this one, it builds the page; hand it the output folder.
- **Talk to the owner in plain words.** Follow "Talking to the owner" in `<skill>/references/evidence.md`: what is happening to users, the causes or the read, what you recommend, the one decision you need, and the report path. Do not paste the report.

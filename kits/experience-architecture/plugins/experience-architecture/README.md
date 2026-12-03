# Experience Architecture

A plugin for Claude Code, Codex and Cursor for understanding and improving how a web app works as one continuous experience: the structure of its pages, the shape of its URLs, its navigation chrome, and what happens to the user's context as they move, go Back, refresh, switch records or arrive from a link.

You describe what feels wrong; it decides which investigations to run, proves what it finds in a real browser, and explains causes and choices in plain English. The technical decisions (where state should live, which routing pattern, how to stage a migration) are its job, not yours.

## Install

The plugin works in Claude Code (on your computer and in cloud sessions), Codex and Cursor. It needs Node 18 or later. Browser checks also use Playwright, which it looks for and asks before installing.

**Claude Code**

```bash
claude plugin marketplace add AtlasScope/agent-kit
claude plugin install experience-architecture@agent-kit
```

Update with `claude plugin marketplace update agent-kit` and `claude plugin update experience-architecture@agent-kit`.

**Claude Code cloud sessions.** Add this to the repo's `.claude/settings.json`, merged with anything already there:

```json
{
  "extraKnownMarketplaces": {
    "agent-kit": { "source": { "source": "github", "repo": "AtlasScope/agent-kit" } }
  },
  "enabledPlugins": { "experience-architecture@agent-kit": true }
}
```

**Codex**

```bash
codex plugin marketplace add AtlasScope/agent-kit
codex plugin add experience-architecture@agent-kit
```

**Cursor.** Cursor reads plain skill folders, so a script copies the skills into `~/.cursor/skills`. Run it from a clone; the same command works on Windows:

```bash
git clone https://github.com/AtlasScope/agent-kit.git
node agent-kit/kits/experience-architecture/plugins/experience-architecture/scripts/install-skills.mjs
```

It installs `/experience-architecture-diagnose`, `-rethink`, `-verify`, `-walkthrough` and `-traction`, and keeps the plugin's files in `~/.experience-architecture/plugin`. Rerun it after a `git pull` to update; add `--uninstall` to remove only what it installed. `--codex` writes the same folders to `~/.codex/skills` if you prefer that to the Codex plugin, and `--dir <path>` targets any other tool that reads skill folders.

To try it in Claude Code for one session without installing: `claude --plugin-dir <clone>/kits/experience-architecture/plugins/experience-architecture`.

## What it does

Three skills and a fourth in preview that you rarely need to name, because describing the problem is enough. A fifth, `/traction`, runs only when you type it.

| Skill | Ask it | What you get |
|---|---|---|
| `/experience-architecture:diagnose` | "The navigation feels broken and I don't know why." "Back does something weird on the orders page." "Do we have too many pages?" | The causes behind the symptoms, each proven in the browser or traced to the line of code; a verdict on whether the structure itself is the problem; the fixes and the one decision it needs from you. Add a focus word (structure, urls, navigation, continuity) to keep it narrow |
| `/experience-architecture:rethink` | "Should we restructure this?" "Give me options." | Which pages should exist, merge or go; two or three genuinely different structures (one ambitious) as a clickable prototype, described as what using each would feel like; a recommendation; a migration plan that keeps old links working. It changes the app only after you pick an option and say go |
| `/experience-architecture:verify` | "Prove this bug." "Did the redesign break anything?" | Browser journeys at desktop, phone and narrow widths, including shared links opened fresh (signed out, same user, another account) and links opened in new tabs; a regression suite you can run in CI |
| `/experience-architecture:walkthrough` (preview) | "It all works but it feels unfinished." "I keep adding things and it never comes right." "Walk through it with me." "Help me turn this into a better app." | A short brief of what the product is for and what people come to do; what using it is like, from a pass through the running app before any code is read, or from following you through a real task; what a change must preserve; a statement of what the product should become; and for each job the most valuable change and the first step worth building. If you asked for the improvement and not only the examination, it carries on through direction, build and verification without making you restart |
| `/traction` | "Where are we losing people?" "People sign up and do nothing." "Is this pricing page any good?" "What should I build next?" | A short plain-English answer about whether people start, reach the product's value, come back and pay: the point first, each number with what it counts and its range, one recommended next move, and what the evidence cannot tell you. It has six jobs and four scripts, listed below |

Walkthrough is new and has not been through the comparison runs the other three have. It is the first part of a wider Product Experience direction: judging how a product looks, reads and flows as well as how its pages connect. [`references/levels.md`](references/levels.md) holds how it develops a direction and sizes a change, and [`references/assignment.md`](references/assignment.md) how one request is carried through the stages.

Walkthrough, Diagnose and Verify are instructed to change no application code, and Rethink only after you choose an option. Those are instructions to the agent. What it can technically write is set by your agent's own permission settings.

## Jobs inside /traction

Type the job after the command, or describe the situation and `/traction` picks. It works on outcomes, and hands page structure and navigation back to Diagnose and Rethink.

| Type | You get |
|---|---|
| `/traction diagnose` | Where people are lost between arriving, starting, reaching value, returning and paying, and which step to work on first. |
| `/traction activation` | Onboarding, first run and empty states reworked so a new person reaches the point of the product, with steps and fields counted before and after. |
| `/traction retention` | Why people do not come back, read from cohorts, and what to change, including which reminders and emails are fair to send. |
| `/traction conversion` | A landing page, pricing page, sign-up or checkout checked and improved, and a view on what to charge. |
| `/traction positioning` | Who the product is for, what they use today, what is different and how to say it, down to the headline. |
| `/traction next` | The belief the plan depends on most, the cheapest test that could prove it wrong, and what each result would change. |

Four Node scripts do the arithmetic. Each reads one input, prints plain text or `--json`, writes no files and works offline.

| Script | Reads |
|---|---|
| `funnel.mjs` | Counts of people at each stage. It gives each step's rate with a range and says when two steps cannot be told apart. |
| `retention.mjs` | An events export or a cohort table. It builds cohort curves, says whether they flatten, and never counts an unfinished period as zero. |
| `experiment.mjs` | A planned A/B test (sample size and how long it will take) or a finished one (the result, after checking the groups are the sizes they should be). |
| `page-check.mjs` | A landing or pricing page saved as HTML. It reports reading level, problems such as a missing call to action or a late price, and deceptive patterns. A URL needs `--allow-network`. |

`/traction` invents no numbers and quotes no industry benchmark as a target. It removes deceptive patterns even when they convert, and it does not spend money, email customers or change live prices without your yes.

Behind the skills are four playbooks (page structure, URLs, navigation chrome, continuity) that Diagnose loads only when the question needs them, so a narrow question stays cheap. Everything is read-only by default.

## The `ea` toolkit

On the Bash PATH while the plugin is enabled (`node <plugin>/scripts/ea.mjs` works too). The skills run it; you can as well. It has no dependencies; browser commands use Playwright if it is available.

```
ea map <app-root>            static model: routes, layouts, chrome, nav graph, ~30 kinds of signal
ea reach <app-root>          clicks from the entry point to every page, pages no link reaches, dead ends, single ways in
ea task <app-root> --path    steps, choices and form fields along a task path; --before prints the change
ea names <app-root>          pages called different things, and names used for more than one page
ea diff <before> <after>     what a restructure changed between two maps
ea crawl <url>               runtime link graph by page region, dead pages, active-state conflicts, duplicates, mobile nav
ea journey <spec.json>       step-by-step journeys with state snapshots, history reconstruction and anomaly checks
ea probe                     the snapshot script, for driving any browser tool by hand
ea transitions <log.json>    anomaly checks and transition map for hand-collected logs
ea prototype <proposal...>   clickable HTML prototype of one or more proposed structures
ea sitemap <model|proposal>  Mermaid site map
ea migrate <model> <mapping> URL migration coverage, redirects, regression journeys
```

The four measuring commands (`reach`, `task`, `names`, `diff`) read source only, write nothing, print plain text or `--json`, and end every report with what they could not see, such as links built while the app runs. [`references/measure.md`](references/measure.md) has the options.

Static discovery covers plain HTML sites, Next.js (App and Pages Router, route groups, parallel and intercepting routes, layouts and templates, `next.config` redirects, middleware guards), React Router (data-router objects, `<Route>` JSX, nested `x/*` mounts, `<Navigate>` redirects, loader guards), React Router 7 and Remix flat routes, and TanStack Router file routes. It follows path aliases, nav-config arrays, URL-helper functions and a path prefix a caller passes to a component. Other frameworks use the crawler and journeys, which work on any site.

## Requirements

- Node 18 or later.
- For `crawl` and `journey`: Playwright, resolved from the project, `$EA_PLAYWRIGHT_DIR`, or `~/.experience-architecture/runtime`. The plugin never installs it. Without it, the skills drive whatever browser tools the session has and analyse the snapshots with `ea transitions`.
- A running copy of the app for browser verification. Static analysis needs only the source.

## Output

Reports and artifacts go to `.experience-architecture/<date>-<topic>/` at the app root, or to the location your project's CLAUDE.md or AGENTS.md names for artifacts. Add it to `.gitignore`.

## Safety and privacy

- Read-only by default. It never edits, commits or changes `.gitignore` unless you ask for implementation after seeing the plan.
- Browser runs block requests that would change data (POST, PUT, PATCH, DELETE) unless a journey spec allows them, and skip logout and delete-style links.
- Journey logs keep typed values and cookie values as a length and fingerprint, including in step descriptions and error messages, mask secret-looking URL parameters, skip password and payment fields, and drop page text before writing. Screenshots are opt-in.
- Blocking write requests reduces risk but does not guarantee nothing changes: some apps change data through ordinary page loads or links. Point browser runs at a local or staging copy with test accounts.
- Reports are checked before they reach you: `ea refs` confirms every cited file and line exists, and findings are labelled verified (reproduced, or certain from code) or discovered (a lead).

## Limits

- The measuring commands count what the source connects. A link in a shared component is counted on every page that imports it, and a link built at runtime is listed as unread, so "not reached" is a lead until a crawl confirms it.
- Static signals are leads. Conditional rendering, CSS breakpoints, runtime data and unparseable code hide things from it; findings are confirmed in code or in the browser before they are reported.
- Route discovery for frameworks outside the list above is manual; the crawler only finds what is linked.
- Journeys cannot judge visual design, and they only exercise the paths someone wrote down. The automatic checks catch generic breakage, not product-specific promises.
- Accuracy, measured on synthetic apps (`tests/results/v0.2-comparison/`): its strength is structural judgment. Plain Claude or the standalone skill found more individual bugs on the larger apps, and long reports sometimes contain wrong details, and `ea refs` catches wrong file and line references but not every wrong statement about code.
- Very short questions ("quick one, keep it short") may be answered without the plugin's skills.
- Product choices (whether tabs should add history entries, whether two related views should merge) are presented as decisions with a recommendation, not as defects.

# The instruments

Four scripts in `scripts/`, Node only, no dependencies. Each reads the one input it is pointed at, prints to the terminal and writes no files. All work offline; only the page checker can use the network, and only with `--allow-network`. Add `--json` to any of them for structured output, `--help` for usage. Exit code 0 means it ran; 2 means the input or options were wrong, with the reason on the error stream.

Run them from this skill's folder, or give the full path to the script.

## Funnel reader

```text
node scripts/funnel.mjs <stages.csv|stages.json> [--stage-column NAME] [--count-column NAME]
                        [--confidence 0.95] [--min-count 30] [--json]
```

Input: the stages in order, first on top, each with the number of people who reached it. CSV needs a header with a stage column (`stage`, `step`, `name` or `event`) and a count column (`count`, `users`, `n`, `people` or `visitors`). JSON is a list of `{"stage", "count"}` or an object with a `stages` list.

Output, in order: the end-to-end rate; the step where most people were lost; the step with the steepest drop; a step table; a from-the-start table; warnings.

How to read it:

- Every rate has a range (a Wilson 95% interval). Tell the user the range in words, not only the point.
- "Most people lost" compares head counts as a share of everyone who entered. "Steepest drop" compares the share of people at each step who stopped. When the top steps' ranges overlap, the script says it cannot name one. Do not name one for it.
- A step where the later stage is larger than the earlier one is marked "not nested" and gets no rate. The export is wrong; fix that first.
- A star marks a step that fewer than `--min-count` people reached.
- The ranges cover chance only. They do not cover bad tracking.

## Retention reader

```text
node scripts/retention.mjs <file.csv> [--period day|week|month] [--event NAME] [--as-of YYYY-MM-DD]
                           [--user-column NAME] [--time-column NAME] [--event-column NAME]
                           [--min-cohort 30] [--flat-threshold 0.03] [--confidence 0.95] [--json]
```

Input, detected from the header:

- **Events**: one row per action, with a user id column and an ISO 8601 time column, and optionally an event name. A person's first row of any kind starts their clock. `--event` counts only that event as coming back (use the first-value action, not page views or logins, when the export has it).
- **Cohort table**: columns `cohort`, `period`, `users`. Period 0 is the cohort's size. Leave unfinished periods out.

A period is 1, 7 or 30 days counted from each person's own first day. Cohorts are labelled by the calendar day, week (Monday, UTC) or month of that first day. A period is shown for a cohort only once it has finished for everyone in it; unfinished periods print as `-` and are never counted as zero. `--as-of` sets the end of the data when the file's last row is not it.

Output: one headline sentence on the shape; the pooled curve with ranges; the cohort table; warnings.

How to read it:

- The headline is one of: flattens at a level, goes to zero, has not flattened, too early to say, or unclear (the fall could be chance).
- The headline is judged on a fixed set of cohorts, the ones that have finished the latest period at least three cohorts share. The pooled curve's last rows come from the oldest cohorts only and can drift for that reason alone.
- "Flattens" means those cohorts lost 3% or less of their remaining people per period over the second half of their finished periods. The cut-off is a convention; change it with `--flat-threshold` and say so if you do.
- Starred cohorts have fewer than `--min-cohort` people. Do not read a trend into them.

## Experiment planner and checker

```text
node scripts/experiment.mjs plan --baseline 0.08 (--mde 0.01 | --mde-relative 0.125)
                            [--alpha 0.05] [--power 0.8] [--daily-visitors 400] [--json]
node scripts/experiment.mjs check (--control 412/5210 --treatment 441/4790 | --file results.csv)
                            [--split 50/50] [--alpha 0.05] [--srm-alpha 0.001]
                            [--planned 12000] [--mde 0.01] [--json]
```

`plan` takes today's rate and the smallest change worth detecting (`--mde` in absolute terms, 0.01 being one percentage point; `--mde-relative` as a share of the baseline). It returns visitors per group and, with `--daily-visitors`, days and whole weeks. It says when the test is too long to be worth running.

`check` takes conversions/visitors for each group, or a CSV with columns `variant`, `visitors`, `conversions` (two rows; the control is the row named `control`, `a` or `baseline`, otherwise the first). `--split` is the intended control/treatment split. `--planned` is the per-group size the plan called for. `--mde` is the change the test was built to find.

How to read `check`:

- The first line is the verdict: did better, did worse, no clear winner, or do not act on this test.
- "Do not act" means the group sizes fail a chi-square test against the intended split (p below 0.001). The raw lift is printed so the user can see what they are being told to ignore. Nothing about which version is better can be concluded.
- "Can support" and "cannot support" lines are the statement to pass on. Quote the range of the difference, never the single lift figure alone.
- Flags: stopped early (smaller group below `--planned`), unusually large change (30% relative or more), fewer than 10 conversions or non-conversions in a group.

Method and assumptions: two groups, each visitor counted once and independently, a yes or no outcome, a measure and stopping point fixed in advance. Rates use Wilson intervals; the difference uses Newcombe's interval built from them; the test is a two-sided two-proportion z-test with pooled variance; sample size uses the standard formula without continuity correction. It does not handle more than two groups, revenue or other non-binary measures, repeated looks, or visitors counted more than once. For those, say the tool does not apply.

## Page checker

```text
node scripts/page-check.mjs <page.html | https://...> [--kind landing|pricing] [--allow-network]
                            [--max-grade 9] [--json]
```

Input: a saved HTML file. A URL is refused unless `--allow-network` is given. For a page built by scripts in the browser, save the rendered page first (the browser's "save as, web page complete", or the outer HTML from developer tools) and check that file.

Output: a count line, then findings in four groups.

- **Deceptive patterns (remove)**: a countdown that starts from page load or a fixed number of minutes; consent, marketing or add-on boxes ticked in advance; decline wording that shames; a fee or billing term only in small print.
- **Problems (fix)**: three or more competing actions in the page's main content (two buttons to one address count once; menu, search, close and tab controls, anything in a closed dialog, and the site header are left out when the page marks a `main` area); first call to action more than 100 words in; no call to action; price only in small print, or missing or late on a pricing page; superlatives with no number or source in the same sentence; reading grade above `--max-grade`.
- **Check by hand**: countdowns it cannot judge, urgency wording, stock and "people viewing" claims, other pre-ticked boxes, a late price on a landing page, two different actions, a main area with no button the markup can identify.
- **Fine**.

Limits, to pass on every time: it reads markup, so it cannot see layout, size, colour or contrast, anything a script adds after load, later checkout steps, how hard cancelling is, or whether any claim, review or number is true. Buttons styled only by a stylesheet (no `button` element, no `btn`, `button` or `cta` class, no `role="button"`) are not seen as actions. The reading grade is the Flesch-Kincaid formula with an approximate syllable counter and is English only. A clean report means these checks found nothing.

## Tests

```text
node --test
```

from this skill's folder runs the suite in `tests/`. The statistics are checked against published worked examples, named in `tests/stats.test.mjs`.

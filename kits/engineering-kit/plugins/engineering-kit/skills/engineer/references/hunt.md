# The hunt

Use this when a bug has survived a first look: it comes and goes, it appeared "at some point", two fixes have not held, or nobody can say what is different about the cases that fail. `diagnosis.md` is the short form; this is the full loop. It is slower on purpose. Each pass ends with something written down that the next pass can stand on.

## The log

Keep one running log for the hunt, in a temporary folder or the project's ignored scratch folder. Four lists, updated every pass:

- **Seen.** What a run, a trace, a stored record or a screenshot showed, with the command and revision. Only observations go here.
- **Explanations.** Every account that fits everything in Seen, each with the observation that would kill it. Keep at least two until one is dead. When only one is left and it has never survived a test that could have killed it, it is still a guess.
- **Ruled out.** Explanations that died, with what killed them. This list is what stops a hunt going in circles.
- **Open.** What nobody has looked at yet and what it would cost to look.

A line moves from Explanations to the cause only when an intervention did it: removing the suspected cause made the failure stop, and putting it back made the failure return.

## The loop

1. **Make it fail on demand.** A failure you cannot trigger cannot be shown fixed. Write the smallest command that fails, and run it with `scripts/repeat.mjs` to learn what kind of failure it is: every time, some of the time, only on the first run, only when runs share a folder, only in parallel. The failure signatures tell you whether you have one bug or several. If it never fails here, the difference between here and where it fails is the first thing to hunt: data, configuration, versions, load, time, order.
2. **Shrink it.** Remove inputs, steps, data and configuration while it still fails. Halve, test, keep the half that fails (Zeller and Hildebrandt's delta debugging, by hand). A smaller case has fewer places for the cause to be and is the test you keep afterwards.
3. **Find the boundary.** There are four ways to cut the search space, and the cheapest one that applies goes first.
   - *In time:* it used to work. `scripts/bisect.mjs --good <rev> --bad <rev> --run "<cmd>"` finds the first failing commit in a throwaway clone; give it `--runs` when the failure is intermittent. Read that commit's diff before believing it.
   - *In space:* follow the bad value backwards from where it is seen to where it was first wrong. At each step ask what wrote it. The defect is where a correct input first produced a wrong output; everything after that is the infection spreading.
   - *By difference:* one case works and a near-identical one fails. List every difference and remove them one at a time.
   - *By layer:* cut the path in the middle (the request as it leaves the browser, the row as it lands in the table) and check which side is already wrong.
4. **Predict, then look.** Before each run, write what each living explanation says you will see. A run whose result every explanation predicted taught nothing; choose the next one so they disagree.
5. **Intervene.** Change one thing. If the failure stops, put the thing back and confirm it returns. For an intermittent failure, "stopped" means zero failures in enough runs: after n clean runs, a true failure rate up to about 3/n is still possible, so a bug that failed one time in ten needs about thirty clean runs before the fix means anything.
6. **Size it.** Say how much was wrong, not only that something was. Where the inputs can be listed or sampled, run the old and the fixed code over all of them and count the difference ("4,586 of 99,999 prices came out a cent low; none do now"). Say since when, and whether wrong results were stored or sent anywhere the fix does not reach.
7. **Ask why it was possible.** The cause is found; now find what let it through: the check that could not fail, the two places that encode one rule, the state nobody owns. Fix that when it is in scope; name it when it is not.

## When it only happens sometimes

Intermittent means a hidden input. Name the candidates and control them one at a time:

| Hidden input | Sign | Control |
|---|---|---|
| Order of tests or events | Passes alone, fails in the suite; `repeat.mjs --fresh` passes | Run the failing test after each other test; look for shared state it does not reset |
| Leftovers on disk, in a database, in a cache | First run differs from later runs | `--fresh`; diff what a run leaves behind with `case.mjs` |
| Time and dates | Fails at month end, across midnight, in another time zone | Fix the clock; run with `TZ` set |
| Concurrency | Fails more under `--parallel`, or under load | Find the two writers; force the interleaving with a barrier, not a sleep |
| Randomness | Different seed, different result | Log the seed; rerun with it |
| The outside world | Fails when a service is slow or returns something unusual | Record the response; replay it |
| Resources | Fails late in a long run | Watch memory, handles, connections, ports |

A sleep or a retry that makes the failure rarer has hidden the bug, not fixed it.

## When it is slow

The same loop, with a number in place of pass or fail. `repeat.mjs` gives the spread; a change smaller than the run-to-run spread has not been shown. Keep the cold run separate. Find where the time goes with a profiler or trace before forming explanations; guessing is especially bad here.

## Stopping

Stop and report when the cause is supported by an intervention, or when the next step needs something outside what the person allowed (production data, a credential, a paid service). Say which. A hunt that ends without a cause still reports: what is ruled out, what remains, and the single observation that would decide between them.

Sources: Zeller, *Why Programs Fail* (2nd ed., 2009), for the infection chain and the scientific method applied to defects; Zeller and Hildebrandt, "Simplifying and Isolating Failure-Inducing Input" (IEEE TSE, 2002); Luo, Hariri, Eloussi and Marinov, "An Empirical Analysis of Flaky Tests" (FSE, 2014), for the causes of intermittent failures; Hanley and Lippman-Hand, "If Nothing Goes Wrong, Is Everything All Right?" (JAMA, 1983), for the rule of three; Agans, *Debugging* (2002).

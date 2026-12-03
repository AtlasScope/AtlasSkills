# Test first

Use this when the person asks for test-first work, when a bug is being fixed (the failing case comes first, always), or when the behavior is easy to state and easy to get subtly wrong: money, permissions, dates, parsing, state machines. Skip it for throwaway exploration and for work whose only honest check is looking at a screen.

## The step

1. **Say the behavior in one sentence** a user of the code would recognise: "an expired coupon is refused at checkout", not "validateCoupon returns false". If you cannot, the design question comes first.
2. **Write one test for it** at the outermost boundary that is still fast and steady: the public function, the HTTP handler, the command. Name it with the sentence. Give it real-looking inputs and assert on what a caller can observe.
3. **Watch it fail, and read why.** The failure must be the assertion you wrote, about the behavior you named. A test that fails because a file does not exist yet has shown nothing about the behavior; add the emptiest thing that lets it reach its assertion, and watch that fail.
4. **Make it pass with the plainest code that could.** No second case yet.
5. **Tidy** with the tests green: names, duplication, the shape of the interface the test just used. The test was the first caller; if it was awkward to write, the interface is awkward.
6. **Next sentence.** Choose the case most likely to break what you just wrote: the empty input, the boundary, the second item, the failure of something it depends on.

Commit, or at least pause, at green. A step that stays red for more than a few minutes was too big: back out and take a smaller one.

## Proof that the test tests the change

`scripts/redgreen.mjs --run "<test command>"` runs the changed tests twice in throwaway copies: once on the old code with only the new tests laid on top, where they must fail, and once on the full change, where they must pass. It reports one of four results: proved; the test passes without the change (it does not test it); the test fails with the change; or the red was not an assertion (a missing import, a compile error), which is not evidence yet. Run it before saying a fix is covered by a test. For a bug fix it is the difference between "there is a test" and "this test would have caught it".

## What makes a test worth keeping

- **It fails when the behavior breaks and only then.** Break the code on purpose in a copy (`case.mjs` with a candidate that changes one line) and see the test notice. A test that survives every such change checks nothing.
- **It is tied to behavior, not structure.** It survives a refactor that keeps behavior. Tests that assert which internal function was called, in which order, break on every tidy-up and teach people to distrust the suite.
- **It runs the real thing where it can.** A real database in a container, a real file in a temp folder, the real parser. Replace only what is slow, costly or not yours to call (a payment provider, the clock, the network), and replace it at the edge with something that behaves like the real one, checked against the real one now and then (`contracts.md`).
- **It reads as an example.** Arrange, act, assert, with the values that matter visible in the test and everything else in a builder.
- **One reason to fail.** When it goes red the name says what broke.

## Choosing cases

Examples find the bugs you thought of. For the ones you did not:

- **Boundaries:** zero, one, many; empty and missing; the last valid value and the first invalid one; the longest and the largest.
- **Properties:** a statement true for every input (decoding what you encoded gives it back; a sorted list has the same items; a total equals the sum of its parts; running it twice changes nothing). A property test with generated inputs covers the space examples cannot.
- **States and orders:** each transition, and the ones that should be refused. The same event twice. Events out of order.
- **Failure of a dependency:** slow, erroring, returning something unexpected.

## Code that has no tests

Do not rewrite it to make it testable before you can show what it does. First pin the current behavior from outside: run it on real inputs and record the outputs as they are, right or wrong (a characterization test). Then find a seam, a place where behavior can be changed or observed without editing the code around it (a parameter, an interface, a module boundary, a subprocess), and put the first real test there. Then change the code.

## What not to do

Do not write the tests after and call it test-first; say which you did. Do not chase a coverage number: coverage shows what ran, not what was checked. Do not weaken, skip or delete a failing test to get green; if the test is wrong, say why and fix the test in its own step.

Sources: Beck, *Test-Driven Development: By Example* (2002); Feathers, *Working Effectively with Legacy Code* (2004), for seams and characterization tests; Claessen and Hughes, "QuickCheck" (ICFP, 2000), for property testing; Petrović and Ivanković, "State of Mutation Testing at Google" (ICSE SEIP, 2018); Inozemtseva and Holmes, "Coverage Is Not Strongly Correlated with Test Suite Effectiveness" (ICSE, 2014).

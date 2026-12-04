# What to build next: the riskiest assumption and the cheapest test

The job is to decide what to build next by finding the belief the plan depends on most and is least sure of, then testing it for the least money and time. It ends with a one-page test card that the user can approve, and after the test, a plain statement of what was learned.

## Find the riskiest assumption

Write the idea as the chain of things that must all be true for it to work. Typical links:

1. These people have this problem, often enough to care.
2. They are not already content with what they use.
3. They will find and try this.
4. It solves the problem for them.
5. They will come back.
6. They will pay this price.
7. It can be built and run for less than that.

For each link, mark the evidence held today using the ranks in `diagnose.md`: counted behaviour, observed sessions, what people said they did, what people said they would do, belief. Then pick the link that is both **least supported** and **fatal if false**. That is the riskiest assumption. It is usually about the customer (links 1, 2, 5, 6) and rarely about whether the thing can be built, and most plans start by building anyway.

State it as a sentence that could turn out false: "At least 1 in 10 freelancers who see the offer will give a card for a $19 plan." A belief that no result could contradict is not testable yet; sharpen it.

## Design the cheapest test that could prove it wrong

Pick the lowest rung that would give a real answer. Each rung costs more and proves more.

| Test | What it can show | Main weakness |
|---|---|---|
| Interviews about past behaviour | The problem exists, how they handle it now, the words they use | Small sample; says nothing about buying |
| A page describing the offer with a real action (waitlist, deposit, pre-order) | Interest strong enough to act | A free sign-up is weak evidence; money or effort is stronger |
| Doing the service by hand for a few customers | The outcome is valued; what the job involves | Does not scale; flattering because of the personal attention |
| A front that looks automated with a person behind it | People use it as designed | Must not deceive in ways that matter to the customer |
| A crude working version for a handful of users | It solves the problem; they return | Costs the most; sunk cost makes a "no" hard to hear |
| A/B test on the live product | The size of an effect on existing users | Needs traffic; only tests variants of what exists |

Rules for any test:

- **It could fail.** If every likely outcome would be read as encouraging, it is a demonstration.
- **It measures behaviour** with something given up: money, time, a real email to a real colleague. Compliments and "I would use that" are worth little.
- **It is honest with the people in it.** A pre-order page says the product is not yet available. Nobody is charged for something that does not exist without being told and refunded. See `off-limits.md`.
- **It is the smallest thing** that tests this one assumption. Extra features test nothing and add weeks.

## Decide in advance what changes the plan

Write the test card before the test runs:

- **We believe** (the assumption, as a sentence that could be false).
- **We will** (the test, who sees it, for how long or how many people).
- **We measure** (one number).
- **We are right if** (the threshold, fixed now).
- **We are wrong if** (the threshold below which the plan changes).
- **In between** (what we do when the result lands between the two: usually one named follow-up, never "keep going and see").
- **Then we will** (the decision each outcome leads to: build, change who it is for, change the price, stop).
- **Cost** (days, money).

Fixing these first is the whole protection against reading success into whatever comes back. With thresholds left open, almost any result can be presented as a win by choosing afterwards which number to look at, which group, and when to stop.

Where the threshold comes from: the figure at which the business works (from price, cost to reach a customer, and retention), or the current rate plus the smallest gain worth the build. Never a borrowed benchmark.

## Size it

For a test with a rate (sign-ups per visitor, payers per trial), run `scripts/experiment.mjs plan` with the baseline and the smallest change that would alter the decision. It returns the people needed per group and the days at the traffic given. The baseline has to be a rate this product measured. With none, do not size the test on a guessed one: say which count would give the baseline and how long collecting it takes, and plan a test that needs no rate (a pre-registered yes or no, a concierge run) in the meantime.

- If the answer is weeks you can afford, run a split test.
- If it is months, a split test is the wrong tool. Test a bolder change, move to a step with more traffic, or use a qualitative rung from the table.
- For tests without a comparison group (a pre-order page, a hand-run service), there is no sample size formula to lean on. Set the threshold in counts ("8 of the first 100 visitors from the newsletter leave a deposit"), and report the result with its range from `funnel.mjs`.

## Read the result

Run `scripts/experiment.mjs check`. In this order:

0. **What was counted.** Say what the test counted as success. If nobody can say, or it is a step before the one losing people (accounts created, when the loss is at first use or payment), a clean win still does not answer the question being asked.
1. **Group sizes.** If the check fails, stop. Something broke the random split, and the comparison is biased in an unknown direction. Find the cause and rerun.
2. **Surprise.** A result far better than anything expected is, most of the time, a tracking or setup fault (Twyman's law: a figure that looks interesting or different is usually wrong). Verify the counting before believing it.
3. **Planned size.** If the test stopped before the planned number because it looked good, the stated chance of a false win no longer holds. Checking repeatedly and stopping at the first significant reading produces false wins several times more often than the nominal 5%.
4. **The range.** Read the range of the difference, and quote it. The single lift number will shrink on rollout more often than it grows, because the tests that get called winners are partly the ones that got lucky.
5. **The card.** Compare with the thresholds written before the test, and take the decision the card names.

"No clear winner" means the test could not tell. It is not evidence that the change does nothing. Say which effect sizes the range rules out.

One test tests one population in one period. It does not show the effect lasts (novelty wears off), or holds for other customers, or leaves unmeasured things unharmed. Name a guardrail measure or two (refunds, cancellations, support contacts) and report them with the result.

## Product/market fit surveys

Sean Ellis's survey asks existing users "How would you feel if you could no longer use this product?" and treats 40% or more answering "very disappointed" as a sign of fit. Useful as one cheap reading and for finding who the very-disappointed users are and what they have in common. Limits: the 40% line is a rule of thumb its author describes as approximate; it was drawn from a set of startups he had seen, with no published study behind it; it only reaches people still using the product, who are the survivors; and small samples swing widely (put the count through `funnel.mjs` to see the range: 12 of 30 is 40% with a likely range from about 25% to 58%). Do not use it as a pass mark. A retention curve that flattens is stronger evidence of the same thing.

## Traps

- "Statistically significant" at a small sample with a large lift is more often a tracking fault than a discovery.
- Survey and interview answers about future behaviour ("would you pay?") overstate what people do. Ask what they did last time.

## Sources

- Ries, E. (2011). *The Lean Startup*. Crown Business. Build-measure-learn, the minimum viable product, and leap-of-faith assumptions.
- Blank, S. G. (2005). *The Four Steps to the Epiphany: Successful Strategies for Products that Win*. Self-published. Testing customer hypotheses before building.
- Maurya, A. (2012). *Running Lean: Iterate from Plan A to a Plan That Works* (2nd ed.). O'Reilly. Ordering risks and testing the riskiest first.
- Kohavi, R., Tang, D., & Xu, Y. (2020). *Trustworthy Online Controlled Experiments: A Practical Guide to A/B Testing*. Cambridge University Press. Twyman's law and peeking (chapter 3), sample size and power (chapter 17), sample ratio mismatch (chapter 21). https://doi.org/10.1017/9781108653985
- Kohavi, R., Longbotham, R., Sommerfield, D., & Henne, R. M. (2009). Controlled experiments on the web: Survey and practical guide. *Data Mining and Knowledge Discovery*, 18(1), 140-181. https://doi.org/10.1007/s10618-008-0114-1
- Fabijan, A., Gupchup, J., Gupta, S., Omhover, J., Qin, W., Vermeer, L., & Dmitriev, P. (2019). Diagnosing sample ratio mismatch in online controlled experiments: A taxonomy and rules of thumb for practitioners. *KDD '19*, 2156-2164. Causes of mismatched group sizes. https://doi.org/10.1145/3292500.3330722
- Johari, R., Koomen, P., Pekelis, L., & Walsh, D. (2017). Peeking at A/B tests: Why it matters, and what to do about it. *KDD '17*, 1517-1525. https://doi.org/10.1145/3097983.3097992
- Simmons, J. P., Nelson, L. D., & Simonsohn, U. (2011). False-positive psychology: Undisclosed flexibility in data collection and analysis allows presenting anything as significant. *Psychological Science*, 22(11), 1359-1366. Why the measure and stopping point are fixed first. https://doi.org/10.1177/0956797611417632
- Newcombe, R. G. (1998). Interval estimation for the difference between independent proportions: Comparison of eleven methods. *Statistics in Medicine*, 17(8), 873-890. The range the checker reports for a difference.
- Ellis, S., & Brown, M. (2017). *Hacking Growth: How Today's Fastest-Growing Companies Drive Breakout Success*. Crown Business. The must-have survey.
- Ellis, S. (2009, December 14). Interview on Venture Hacks, where he calls the 40% line approximate. https://venturehacks.com/sean-ellis-interview

# Diagnose: where the product loses people

The job is to say which stage to work on first and why, from whatever evidence exists. It ends with one stage named, the evidence behind the choice, and what would change the answer.

## The five stages

Use these names with the user. Map the product's own events onto them before reading any number.

| Stage | The question | Typical evidence |
|---|---|---|
| Arrive | Does the right person land, and understand what this is? | Visits by source, landing page, search terms |
| Start | Do they begin (sign up, install, open)? | Visit to sign-up rate, form drop-off |
| Reach value | Do they get the thing they came for, once? | Share of new accounts that complete the first-value action |
| Come back | Do they return without being pushed? | Cohort retention |
| Pay | Do they pay, and keep paying? | Trial to paid, churn of paying accounts |

"Reach value" needs a definition before it can be counted. If the product has none, write one with `activation.md` first; a diagnosis without it can only cover the stages around it.

## Method

1. **Collect what exists.** Analytics exports, a funnel screenshot typed into a CSV, a database count, payment provider figures, support tickets, session notes, the product itself. Note the date range of each. Numbers from different windows do not belong in one funnel.
2. **Check the counts are people and are nested.** Each stage must count people who also reached the stage before. Events per stage, or stages from different sources, give rates above 100% or meaningless ones.
3. **Check the sources against each other.** Where two files give the same rate (the share of sign-ups who reach the first value moment, say), work it out from both. If they disagree by more than their ranges, say so before any conclusion: they cover different periods or define the step differently, and one agreed definition is the first thing to ask for.
4. **Run `scripts/funnel.mjs`.** Read both headline lines. Most people lost and steepest drop are different questions.
5. **Run `scripts/retention.mjs`** if there is an events file or cohort table. The shape matters more than any single week.
6. **Rule out a leak that is not a product problem.** Wrong traffic (an ad or post that brought people who were never going to use it) shows as a healthy page with a terrible start rate from one source. Split by source when the export allows.
7. **Choose the stage** with the order below.
8. **Say what the numbers cannot show.** A funnel says where people stop. It does not say why. Name the cheapest way to learn why: five session recordings, five short calls with people who stopped at that step, or using the product as a newcomer.

## Choosing the stage

Work back to front. A later stage that is broken makes work on earlier stages wasteful, because the people you add leave anyway.

1. If retention goes to zero, work on value and retention before anything else. More sign-ups into a product nobody keeps only costs money. If the curve flattens at any level above zero, there is a group the product works for; find out who they are (see `retention.md`).
2. If people who reach value come back but few reach value, work on activation.
3. If the product retains and activates but few start, work on the page and the sign-up.
4. If people stay and do not pay, work on pricing and the paid boundary.

Then adjust for two things the numbers do not carry:

- **Room.** A step at 80% has little room; a step at 27% may have a lot, or may be a hard filter that should stay hard (payment, identity checks).
- **Cost and speed of learning.** A step with heavy traffic gives a clear answer in days. A step that 60 people reach each month cannot be A/B tested this year (run `experiment.mjs plan` to see); learn there by talking to people.

A proportional improvement at any single step raises the final number by the same proportion. Fixing a step from 20% to 24% and fixing another from 50% to 60% both add 20% to the end of the funnel. Rank by which is achievable.

## When the reader will not rank

If the steepest-drop line says the steps cannot be told apart, the data does not support picking between them. Say that plainly. Choose by the back-to-front order and by cost, and say the choice rests on that.

## When there is no data

Do not estimate a funnel. Give the smallest tracking plan that answers the question: one event per stage, each with a user id and a time, counted per person. State how long it must run before `funnel.mjs` gives ranges narrow enough to act on, using the traffic the user reports. In the meantime, walk the product as a new user and report where you got stuck, labelled as one person's observation.

## Evidence strength

| Kind | Trust for "where" | Trust for "why" |
|---|---|---|
| Counted behaviour, nested, one window | High | None |
| Session recordings, usability sessions | Low (few people) | High |
| What users say in interviews about past behaviour | Low | Medium to high |
| What users say they would do | Low | Low |
| The team's belief | Label it as a guess | Label it as a guess |

## Traps

- The step with the most people lost is usually the first one, because everyone passes through it. That makes it the largest pool, not always the best place to work; choose by how much room the step has and what a fix costs.
- A funnel export often mixes time windows or counts events instead of people. If a later stage is bigger than an earlier one, the reader refuses the step. Fix the export; do not work around it.

## Sources

- Kohavi, R., Tang, D., & Xu, Y. (2020). *Trustworthy Online Controlled Experiments: A Practical Guide to A/B Testing*. Cambridge University Press. Chapter 3 on distrusting surprising numbers. https://doi.org/10.1017/9781108653985
- Wilson, E. B. (1927). Probable inference, the law of succession, and statistical inference. *Journal of the American Statistical Association*, 22(158), 209-212. The interval the funnel reader uses. https://doi.org/10.1080/01621459.1927.10502953
- Brown, L. D., Cai, T. T., & DasGupta, A. (2001). Interval estimation for a binomial proportion. *Statistical Science*, 16(2), 101-133. Why the Wilson interval is preferred to the textbook one at small counts. https://doi.org/10.1214/ss/1009213286
- Fader, P. S., & Hardie, B. G. S. (2007). How to project customer retention. *Journal of Interactive Marketing*, 21(1), 76-90. Why a cohort curve flattens: the people most likely to leave go first. https://doi.org/10.1002/dir.20074
- Blank, S. G. (2005). *The Four Steps to the Epiphany: Successful Strategies for Products that Win*. Self-published. Talking to customers to learn why, before building.

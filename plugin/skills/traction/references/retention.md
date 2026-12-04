# Retention: why people would come back

The job is to say whether people return, why they would, what brings them back, and which ways of bringing them back are off limits. It ends with the retention curve read in plain words, the natural frequency of the product, and a short list of honest return paths.

## Read the curve first

Run `scripts/retention.mjs` on an events export or cohort table. Three shapes matter.

- **Flattens above zero.** Some people keep using the product. The level is the share of new users it works for. Work is then about raising the level (more people reaching value) and finding out who the stayers are.
- **Goes to zero.** Nobody keeps it. Reminders and emails will not fix this; the product does not yet solve a recurring problem for these people. Go to `positioning.md` and `experiments.md`.
- **Still falling or unclear.** Too few finished periods or people. Say so, and say when the data will be enough.

A curve flattens partly because the people most likely to leave go first, which leaves a more loyal remainder. A flat tail therefore does not show the product getting better with age, and a rising average retention across all users can come from the mix of old and new cohorts alone. Compare cohorts at the same age.

Choose the period from the product's natural frequency. A tool people need monthly (invoicing, payroll) will look dead on a daily chart and healthy on a monthly one. Ask: how often does the underlying problem occur in the customer's life? Retention cannot honestly exceed that frequency.

## Who stays

When the curve flattens, split stayers from leavers and look for what differs before the split happened: where they came from, what they did in the first session, what kind of customer they are. Five conversations with stayers about the last time they used the product ("what were you doing just before you opened it?") usually say more than the events do. A difference found this way is a lead. Stayers doing more of an action does not show the action makes people stay.

## Why they would come back

A person returns for one of three reasons, in falling order of strength:

1. **The problem came back.** Next month's invoices, the next trip, the next report. The product needs only to be the remembered answer. This is the reason to build on.
2. **Something of theirs is there.** Their data, their history, their collaborators, their settings. Stored value makes returning cheaper than starting elsewhere. Honest when the person can take their data out; a trap when they cannot.
3. **The product told them something they wanted to know.** A payment arrived, a colleague replied, the thing they were waiting for is ready.

A habit, in the research sense, is a behaviour cued by a stable context and repeated until the cue triggers it with little deliberation. It forms through repetition in the same context, and slowly: in the best-known field study the time to reach a plateau of automaticity ranged from 18 to 254 days across people and behaviours. The practical reading: tie the product to a cue that already exists in the customer's week (month-end, the Monday meeting, a job finishing), and make the repeated action quick. Do not expect a habit from a product used a few times a year.

## What brings them back

Every prompt (email, push, in-app notice, digest) passes one test: **would this person thank you for it if they knew why you sent it?**

- Passes: something they asked to be told, something that changed in their own data, a deadline that is theirs, a result that is ready.
- Fails: "we miss you", activity invented to give a reason to notify, a streak about to break, anything sent because the dashboard dipped.

Rules for prompts:

- The person chose it, or it is strictly about their own account. Marketing email needs consent that was not pre-ticked.
- Each message says what happened and has one action. No bait subject lines.
- Stopping is one click and takes effect at once.
- Frequency is capped by the product's natural frequency.
- Measure prompts by what happens after the click and by unsubscribes, not by opens.

## What is off limits

Engagement can be raised by means that work against the person. This skill does not use them; `off-limits.md` holds the full line. For retention specifically:

- **Variable rewards built to keep people checking.** Unpredictable payoffs sustain behaviour strongly; that is the mechanism of slot machines, established in animal learning research in the 1950s. Use it only where the variation is the real content (new messages, new results), never as a designed drip.
- **Streaks and loss threats** that punish a missed day. Loss framing can move behaviour, and its size is contested; either way, manufacturing a loss to hold someone is manipulation.
- **Guilt, fake social pressure, invented activity.**
- **Making it hard to leave.** Cancelling takes no more steps than signing up, through the same channel. Data export works.
- **Dark retention offers**: a discount shown only to people who reach the cancel page is fine; hiding the cancel button behind it is not.

Retention that depends on any of these is counted as a problem to fix. Report it that way.

## Retention economics, stated carefully

The claim that small retention gains produce large profit gains comes from Reichheld and Sasser's 1990 article, widely quoted as a 5% cut in customer defections raising profits by 25% to 85%. The figures were modelled from a handful of service industries, and the 5% is five percentage points (for example, defections falling from 10% to 5%, a halving). Later work found long-standing customers are not reliably more profitable, and that Net Promoter Score, from the same author, did not predict growth better than other satisfaction measures. Use the direction (kept customers compound) and compute the value for this product from its own margin and churn. Do not quote the 25% to 85% range as a forecast.

## Traps

- Averages across all users hide retention. One blended "monthly active" number can rise while every cohort decays. Use cohorts.
- New cohorts have few finished periods. Reading their unfinished weeks as drop-off invents a decline.

## Sources

- Fader, P. S., & Hardie, B. G. S. (2007). How to project customer retention. *Journal of Interactive Marketing*, 21(1), 76-90. https://doi.org/10.1002/dir.20074
- Wood, W., & Neal, D. T. (2007). A new look at habits and the habit-goal interface. *Psychological Review*, 114(4), 843-863. https://doi.org/10.1037/0033-295X.114.4.843
- Lally, P., van Jaarsveld, C. H. M., Potts, H. W. W., & Wardle, J. (2010). How are habits formed: Modelling habit formation in the real world. *European Journal of Social Psychology*, 40(6), 998-1009. The 18 to 254 day range is from the abstract; the upper end is a model extrapolation beyond the 84-day study. https://doi.org/10.1002/ejsp.674
- Ferster, C. B., & Skinner, B. F. (1957). *Schedules of Reinforcement*. Appleton-Century-Crofts. https://doi.org/10.1037/10627-000
- Gal, D., & Rucker, D. D. (2018). The loss of loss aversion: Will it loom larger than its gain? *Journal of Consumer Psychology*, 28(3), 497-516. The case that loss aversion is weaker and less general than usually claimed. https://doi.org/10.1002/jcpy.1047
- Reichheld, F. F., & Sasser, W. E. (1990). Zero defections: Quality comes to services. *Harvard Business Review*, 68(5), 105-111. The article's own text was not reachable when this file was written; the 25% to 85% figure is as reported by later sources.
- Reinartz, W., & Kumar, V. (2002). The mismanagement of customer loyalty. *Harvard Business Review*, 80(7), 86-94.
- Reichheld, F. F. (2003). The one number you need to grow. *Harvard Business Review*, 81(12), 46-54.
- Keiningham, T. L., Cooil, B., Andreassen, T. W., & Aksoy, L. (2007). A longitudinal examination of net promoter and firm revenue growth. *Journal of Marketing*, 71(3), 39-51. https://doi.org/10.1509/jmkg.71.3.039

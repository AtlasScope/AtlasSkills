# Conversion: landing and pricing pages, sign-up, checkout

The job is to get more of the right people to start and to pay, using only persuasion that is true. It ends with the page checked by the script, a ranked list of changes, any rewritten copy, and what to measure.

## Before you start

Work these out from PRODUCT.md and the page, and state your answers before the work. Ask only when a wrong guess would waste the whole job:

- What is the one thing a visitor should do on this page?
- Who is arriving, and from where: a search, an advert, a recommendation?
- What proof is really there: customer numbers, named customers, reviews, results? Only real ones.

## Order of work on a page

1. When the page can be opened, capture it whole at 390 and 1440 wide before changing anything. Most visitors are on a phone; judge that one first.
2. Run `scripts/page-check.mjs` on the page. Remove every deceptive pattern it finds before anything else, and go through its "check by hand" items with the page open. With only source code and no way to render it, write the page's visible text, buttons, links, form fields (with their starting values) and scripts into one HTML file, say that it is a reconstruction, and check that. Then search the source for what a reconstruction misses: boxes that start ticked (`defaultChecked`, `checked`, state that starts `true`), countdowns, and decline labels.
3. Read the page as a stranger for five seconds, then answer from memory: what is this, who is it for, what do I do next, what does it cost? Whatever you could not answer is the first fix. This is one reader's test; label it as that.
4. Check the page says the same thing as whatever sent the visitor (the ad, the search result, the post). A mismatch loses people before the page gets read.
5. Work through the sections below, and the page part by part with "The page, top to bottom".
6. Check the basics a page checker cannot: text that is hard to read and buttons too small to press are measured by `/keen audit`, and a slow page loses visitors before any of this matters, which is `/engineer`'s to measure. Offer whichever applies as a next step, the slow page first.
7. Decide how the change will be judged before shipping it (`experiments.md`).
8. When the job was the edit, capture the page again at both widths; the before and after go with the report.

## What a landing page has to do

In this order, each in the customer's words (`positioning.md` supplies them):

1. **Say what it is and who it is for** in the headline and one line under it. A stranger should be able to repeat it.
2. **Offer one action**, beside the headline and again after the argument. Other actions are quieter or gone. The checker counts competing actions.
3. **Show the result**: the product doing the job, a real screen, a real output. A picture of the outcome does more than adjectives.
4. **Answer the reasons not to act.** A person switching to something new is held back by the trouble of changing and by worry about the new thing, usually more than they are pulled by its benefits. Name the worries (how long does setup take, can I leave, what happens to my data, does it work with what I have) and answer each with a fact.
5. **Give evidence someone could check**: named customers with permission, numbers with their basis, a way to try it. See "Proof" below.
6. **State the price or the way to see it.** People asked to commit before learning the cost feel misled even when nothing was hidden.

Cut everything else. Length is fine when every part answers a question the visitor has; padding is not.

## The page, top to bottom

The table describes a long page. When the page is short on purpose (the project's notes say so, or it is plainly one screen by design), judge only the parts it has and do not add a section the design left out. If a missing part is costing visitors, say so as a finding and let the user decide.

| Part | It works when |
|---|---|
| Headline | It says what the visitor gets, in their words, and would not fit a competitor's page unchanged. Not a slogan |
| Line under the headline | It says who it is for and how it works, in one or two sentences |
| Main button | There is one action, repeated down the page with the same words each time. The label says what happens ("Start free trial"), and what it costs or does not cost is beside it |
| First screen | On a phone, the headline, the line under it and the button are all visible without scrolling |
| Picture | It shows the real product doing the thing, not an abstract illustration or a stock photo |
| Proof | It is specific and real: a named customer, a number with its source, a quoted review. It sits near the button |
| Benefits | Each is something the visitor gets, followed by the feature that delivers it. Three to five, not twelve |
| Doubts | The page answers the questions that stop people: price, effort to set up, what happens to their data, how to leave |
| Form | It asks only for what is needed to start. Removing a field needs a yes first (`activation.md`). Errors appear beside the field in plain words |
| Other links | Nothing on the page competes with the main action. Menus and footers are quiet |
| End of the page | The offer and the button again, for the person who read everything |

Rules for rewriting the page:

- **Nothing invented.** No made-up testimonials, customer counts, logos, ratings or "as seen in". If there is no proof yet, the page says what is true and leaves the space out. List what proof would help most.
- **Claims stay as they are unless the user confirms them.** Rewrite for clarity; do not strengthen a promise.
- **Clear before clever.** If a line needs to be read twice, rewrite it.
- **The price, if there is one, is easy to find.**

## Words

- Use the customer's nouns and verbs, taken from interviews, reviews and support messages. If they say "chasing late payers", the page does not say "receivables management".
- One idea per sentence. The checker reports a reading grade; aim for grade 9 or below for general audiences. The grade measures sentence and word length only.
- Replace each superlative with the fact behind it. "Fastest" becomes the measured time. A claim nobody can check is discounted by readers and, in advertising law, a claim the seller cannot substantiate is a liability.
- Buttons say what happens next ("Start free trial", "See pricing"). If a card is needed for the trial, the button or the line under it says so.

## Proof

- Testimonials and reviews must be real, from real customers, shown with permission, and not edited to change their meaning. Fake or paid-and-undisclosed reviews are deceptive.
- Counts ("4,000 teams") must be true today and mean what a reader will take them to mean.
- Social proof is weaker and more situation-dependent than its reputation. The well-known hotel towel study, where a "most guests reuse" message beat an environmental appeal, did not replicate cleanly; a pooled analysis of the original and later studies found the effect small and uncertain. Use real proof because visitors want to know others rely on the product. Do not expect a set lift.

## Urgency, scarcity, discounts

Allowed when true: a price that rises on a stated date and then rises; a cohort with a real seat limit; a discount with a real end. The page states the terms. Everything else in this family is in `off-limits.md`. The checker flags timers, stock counts and urgency wording; for each, name the fact that makes it true or remove it.

## Sign-up and checkout

- Count fields. Remove each one the product does not need at this moment (`activation.md`).
- Show the full price, including fees and tax where known, before the step where payment details are entered. Costs revealed late are drip pricing.
- No pre-ticked boxes for marketing, add-ons or upgrades.
- The decline option is plain ("No thanks").
- For subscriptions: say before purchase what is charged, when, that it renews, and how to cancel. Cancelling is as easy as signing up.
- Errors say what is wrong and keep what was typed.

## Pricing

Evidence about price, weakest to strongest: what the team thinks, what people say they would pay, what people pay elsewhere for the same job, what people do when shown a real price.

- **Anchor to the alternative.** What does the customer spend today on the job (another tool, a person's hours, the cost of it going wrong)? The price must make sense against that, and the page can say so if it is true.
- **Van Westendorp's price sensitivity questions** give a quick range from a survey. Ask the target customer four questions: at what price would this be so cheap you would doubt its quality; a bargain; getting expensive but still worth considering; too expensive to consider. Plot the cumulative answers; the crossing points bound an acceptable range. Limits: answers are stated intent with no money at stake, respondents anchor on prices they already know, it says nothing about volume or profit, and with fewer than a few dozen qualified respondents the curves are noise. Use it to find a range to test, never as the answer.
- **Test with real prices carefully.** Showing different prices to different visitors at the same time can be unfair and, in some places and sectors, unlawful; it also angers customers who compare notes. Prefer testing packaging, a price for new customers from a date, or a real pre-order.
- **Plans.** Each plan is for a kind of customer you can name. A plan that exists only to make another look good is the decoy effect, a lab finding (adding a clearly worse option shifts choice toward its neighbour) that later studies with realistic products often failed to reproduce. Do not build pricing on it.
- **Anchoring and framing.** A high number seen first shifts later judgments, and the same fact framed as a loss or a gain can change choices; both come from lab studies of judgment, and the size of loss aversion is disputed. An honest anchor is the true cost of the alternative. A crossed-out "was" price the product never sold at is a false reference price.
- **Free trials and free plans.** A trial ends by stopping, or by charging only after a clear reminder with the amount and date. A card taken "just to verify" that is then charged silently is on the wrong side of the line.

## Judging the result

State the conversion rate before with its range. Run `experiment.mjs plan` for the change you hope to see. If traffic allows a split test, run it to the planned size and check it with `experiment.mjs check`. If it does not, ship the removals of deceptive patterns and plain fixes without a test, and for the rest say what a before-and-after comparison can and cannot show.

When the page was rewritten, the answer says what a visitor now learns in the first five seconds that they did not before and what was cut, and is plain that the change should help and has not been shown to. Name the one number to watch (visits that end in the main action). Under "Does the user need to do anything", list the proof the page still lacks. In the detail, each change before and after.

Removing a deceptive pattern may lower the measured rate. Report that as the true rate becoming visible, and look at refunds, cancellations and complaints alongside it.

## Traps

- The reading-level grade and the page checker see markup and word length. They cannot see layout or truth. A clean report is not a certificate.
- Loss framing, social proof and defaults move behaviour less reliably than their reputations suggest, and each has replication caveats recorded in the sources below. Treat them as hypotheses to test on this product.

## Sources

- Gourville, J. T. (2006). Eager sellers and stony buyers: Understanding the psychology of new-product adoption. *Harvard Business Review*, 84(6), 98-106. Why people overvalue what they have and sellers overvalue what they offer.
- Moesta, B., with Engle, G. (2020). *Demand-Side Sales 101: Stop Selling and Help Your Customers Make Progress*. Lioncrest. The anxieties and habits that hold a buyer back.
- Kahneman, D., & Tversky, A. (1979). Prospect theory: An analysis of decision under risk. *Econometrica*, 47(2), 263-291. https://doi.org/10.2307/1914185
- Tversky, A., & Kahneman, D. (1981). The framing of decisions and the psychology of choice. *Science*, 211(4481), 453-458. https://doi.org/10.1126/science.7455683
- Tversky, A., & Kahneman, D. (1974). Judgment under uncertainty: Heuristics and biases. *Science*, 185(4157), 1124-1131. Anchoring. https://doi.org/10.1126/science.185.4157.1124
- Gal, D., & Rucker, D. D. (2018). The loss of loss aversion: Will it loom larger than its gain? *Journal of Consumer Psychology*, 28(3), 497-516. https://doi.org/10.1002/jcpy.1047
- Cialdini, R. B. (2009). *Influence: Science and Practice* (5th ed.). Pearson/Allyn & Bacon. The six principles; read with the replication record below.
- Goldstein, N. J., Cialdini, R. B., & Griskevicius, V. (2008). A room with a viewpoint: Using social norms to motivate environmental conservation in hotels. *Journal of Consumer Research*, 35(3), 472-482. https://doi.org/10.1086/586910
- Bohner, G., & Schlüter, L. E. (2014). A room with a viewpoint revisited: Descriptive norms and hotel guests' towel reuse behavior. *PLoS ONE*, 9(8), e104086. A failed replication. https://doi.org/10.1371/journal.pone.0104086
- Scheibehenne, B., Jamil, T., & Wagenmakers, E.-J. (2016). Bayesian evidence synthesis can reconcile seemingly inconsistent results: The case of hotel towel reuse. *Psychological Science*, 27(7), 1043-1046. https://doi.org/10.1177/0956797616644081
- Genschow, O., Westfal, M., Crusius, J., Bartosch, L., Feikes, K. I., Pallasch, N., & Wozniak, M. (2021). Does social psychology persist over half a century? A direct replication of Cialdini et al.'s (1975) classic door-in-the-face technique. *Journal of Personality and Social Psychology*, 120(2), e1-e7. One Cialdini finding that did replicate. https://doi.org/10.1037/pspa0000261
- Open Science Collaboration. (2015). Estimating the reproducibility of psychological science. *Science*, 349(6251), aac4716. Why single lab findings need caution. https://doi.org/10.1126/science.aac4716
- Huber, J., Payne, J. W., & Puto, C. (1982). Adding asymmetrically dominated alternatives: Violations of regularity and the similarity hypothesis. *Journal of Consumer Research*, 9(1), 90-98. The decoy effect. https://doi.org/10.1086/208899
- Frederick, S., Lee, L., & Baskin, E. (2014). The limits of attraction. *Journal of Marketing Research*, 51(4), 487-507. Its failure to reproduce with realistic choices. https://doi.org/10.1509/jmr.12.0061
- Van Westendorp, P. H. (1976). NSS-Price Sensitivity Meter (PSM): A new approach to study consumer perception of prices. *Proceedings of the ESOMAR Congress*. The paper is real and widely cited; its page numbers and exact title wording could not be confirmed from a source reached when this file was written.
- Flesch, R. (1948). A new readability yardstick. *Journal of Applied Psychology*, 32(3), 221-233. https://doi.org/10.1037/h0057532
- Kincaid, J. P., Fishburne, R. P., Rogers, R. L., & Chissom, B. S. (1975). *Derivation of new readability formulas (Automated Readability Index, Fog Count and Flesch Reading Ease Formula) for Navy enlisted personnel*. Research Branch Report 8-75, Naval Technical Training Command. https://doi.org/10.21236/ADA006655
- Federal Trade Commission. (2022). *Bringing Dark Patterns to Light*. Staff report. https://www.ftc.gov/reports/bringing-dark-patterns-light

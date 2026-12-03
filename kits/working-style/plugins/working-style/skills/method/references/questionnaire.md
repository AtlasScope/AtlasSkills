# Ask: a questionnaire someone else can fill in

Use this when a decision is stuck on facts or preferences that neither you nor the user has: the accountant's view, a supplier's limits, a co-founder's priorities, a customer's habits. The output is one file that person can answer cold, without the conversation that produced it, in the time they were told it would take.

## Work out the questions

1. Write the decision in one sentence. Every question must be able to change it. For each candidate question ask "what would we do differently for each possible answer?" If the answer is "nothing", cut it.
2. Look up what can be looked up. Do not ask a person for something a document, a contract, a pricing page or the code already states.
3. Ask the person who knows. A question the reader cannot know the answer to (your budget, your internal plans) produces a guess. Split questions across people if needed, one file each.
4. Keep it short. People finish short questionnaires and abandon long ones. If there are more than about ten questions, some are not decision-changing.

## Wording rules

- **One thing per question.** "How satisfied are you with price and delivery?" has two answers. Split it.
- **Neutral.** Do not signal the answer you hope for. No "don't you think", no "we believe X; do you agree". Asking people to agree or disagree with a statement pulls answers toward agreeing; ask the direct question with balanced options.
- **Plain, specific words.** Give the unit and the period: "how many orders in a typical week", not "how busy are you". Spell out or define every abbreviation.
- **Self-contained.** No "as discussed" or "option B". State the fact or describe the option in the question, or in a `Context:` line under it.
- **Choices that cover every case once.** Options must not overlap (0-49, 50-99, not 0-50, 50-100). Include "Other" when the list might be incomplete.
- **Let people say they do not know.** For factual questions put "Don't know" on every list of choices. A forced guess looks the same as knowledge once it is in the file. (For opinion surveys of the general public the research is less one-sided, because a "don't know" box also gives people an easy way out. This file goes to a named person about facts they may or may not hold, so offer it.)
- **Closed when you know the possible answers, open when you do not.** Open questions cost the reader more; use them where the reader's own words matter.
- **No recommended answers.** In `pressure` every question carries your recommendation. Here that would lead the reader. Say instead what happens by default if no answer arrives.

## Order

Start with the easiest factual questions. Keep questions on one subject together. Put the hardest or most sensitive near the end. Earlier questions colour later ones, so do not put a question that frames the subject ("what went wrong with the last supplier?") just before a rating.

## The file

Save it where the repository keeps documents for people, or `docs/questions/<date>-<who>-<topic>.md` if there is no such place.

```markdown
# Questions for <who>: <topic>

Decision: <what the answers will decide, in one sentence>
Owner: <who is asking and where answers go>
Reply by: <a date, such as 2026-12-12>
Time needed: <honest estimate, such as 10 minutes>
If we hear nothing: <the default that will be taken on that date>

<Two or three sentences of background the reader needs. Define terms here.>

## 1. <Question text?>

Context: <the fact this question depends on, if any>

- <Option>
- <Option>
- Other (please say)
- Don't know

## 2. <Open question text?>
```

The checker reads exactly this shape: `Label: value` lines before the first question, each question as a heading starting with its number, choices as list items.

## Check it

```bash
node scripts/check-questionnaire.mjs <file.md>
```

Fix every problem it reports. It cannot judge the things below, so read for them yourself:

- Would each possible answer change what we do?
- Can this reader know the answer?
- Read each question as the reader, with none of your context. Is there a word that means something specific to us and nothing to them?
- Answer it yourself as a trial. Wherever you hesitate over what is being asked, reword.

## Handing back

Tell the user who it is for, how many questions, the reply date, and the default if nobody answers. Offer to draft the message that sends it; do not send anything yourself.

## Sources

- Don A. Dillman, Jolene D. Smyth and Leah Melani Christian, *Internet, Phone, Mail, and Mixed-Mode Surveys: The Tailored Design Method*, 4th ed., Wiley, 2014. ISBN 978-1-118-45614-9.
- Jon A. Krosnick and Stanley Presser, "Question and Questionnaire Design", chapter 9 in *Handbook of Survey Research*, 2nd ed., eds. Peter V. Marsden and James D. Wright, Emerald, 2010. https://web.stanford.edu/dept/communication/faculty/krosnick/docs/2010/2010%20Handbook%20of%20Survey%20Research.pdf
- Jon A. Krosnick, "Response strategies for coping with the cognitive demands of attitude measures in surveys", *Applied Cognitive Psychology* 5(3), 1991, 213-236. https://doi.org/10.1002/acp.2350050305
- Pew Research Center, "Writing Survey Questions". https://www.pewresearch.org/writing-survey-questions/

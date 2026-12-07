# Onboarding and activation

The job is to get a new person to the first moment the product does what they came for, by the shortest honest path. It ends with a written first-value moment, the current path to it counted in steps, and specific cuts and changes, made on the screens when the user asked for the edit.

## Define the first-value moment

Write one sentence: "A new person has reached value when they have ___ and seen ___." It must be:

- **An outcome for them.** "Sent an invoice a client can pay" qualifies. "Completed profile" and "finished the tour" do not; those are the product's needs.
- **Observable.** One event the product can count.
- **Early.** Reachable in the first session if at all possible.

Test the definition against data when there is any: compare cohort retention for people who did the action in their first week with people who did not (`retention.mjs` on each group). A large gap supports the definition. It does not prove the action causes retention. People who were always going to stay also do more in week one, so pushing everyone through the action may move the activation number without moving retention. Published "magic number" stories from well-known companies have this weakness. Treat the definition as a hypothesis and check retention after any activation change.

## Shorten the path

List every step between arriving and the first-value moment: each screen, field, decision, wait and email round-trip. Then go through the list with the behaviour model below.

Fogg's model says a behaviour happens when motivation, ability and a prompt are present at the same moment. For a new user motivation is whatever they arrived with and it only falls from there, so the lever with the most reach is ability: make the next step easier. For each step ask:

1. **Can it go?** Anything asked for the product's convenience (team size, role, how did you hear about us) goes, or moves to after value.
2. **Can it move later?** Email verification, payment details, profile, invitations, permissions. Ask at the moment the product needs it and the person can see why.
3. **Can the product do it for them?** A sensible default, a prefilled example, import from what they already have, a template. Defaults are powerful because most people keep them, which is the reason they must be set in the person's interest (see `off-limits.md`).
4. **Is the prompt there?** At each step there is one obvious next action, visible without reading.
5. **Does it need a wait?** A wait with nothing to do is where people leave. Show progress or let them continue.

Count steps and fields before and after. That count is the proof the user can see.

Sign-up walls: asking for an account before any value is the most common needless step. If the product can show its result first (a preview, a sample, a working draft), let it, and ask for the account when there is something to save.

## Empty states

A new account is empty, and an empty screen says nothing about what the product does. For each main screen in its empty form, check it has:

- one sentence saying what will appear here, in the customer's words;
- one action that starts it, the same action as the first-value path;
- when honest and useful, an example of the filled state (sample data clearly marked as sample and removable in one click).

Never fill an empty state with fake activity that looks like the person's own or other users' real data.

## Guidance that helps and guidance that does not

- Teach inside the task. A hint at the moment of need beats a tour before it. Product tours that must be clicked through are a step; count them as one.
- Progress indicators help when the remaining steps are few and real. The endowed-progress finding (people given a head start on a loyalty card finished more often) comes from one field study at a car wash; it justifies showing true progress already made, and does not justify inventing progress.
- Checklists work as a map of what is possible. They fail as a gate before value.
- Fewer choices at the start. The evidence that more options reduce action is mixed: the best-known study found it, and a later meta-analysis of 50 studies found an average effect near zero with wide variation. The safe reading is practical. Every choice on the first screen is a decision the person must make before they understand the product, so defer the ones that can wait.

## Walk the path and fix it

When the user asked for the change itself (the first few minutes redesigned, not only a plan), walk the product and edit it. Work out two things from PRODUCT.md and the product, and state them before you start; ask only when you cannot tell the first one:

- The first real result for a new person, one thing they can see or hold ("their first invoice sent", "their own data on the chart"). This is the first-value moment above. If PRODUCT.md names the newcomer but not their first result on this screen, propose one and say you did.
- What the product truly needs from them before that can happen.

Then:

1. **Walk it as a new person.** Start empty on this computer: the project's own way of starting fresh, or a new account on a copy running here. Create an account on the live product only after a yes, and never press a control that sends, pays or deletes for real. Go from the first screen to the first real result and capture every screen at 390 wide. Count the screens, the fields to fill in and the decisions to make. Note roughly how long a person would take, reading and typing; your own tool time is not that number. It is a reading of your own walk, not a measured rate, so gate 1 does not cover it: call it an estimate every time it appears and never feed it to a script.
2. **Sort every step and field** on that path: needed for the first result, needed later, or never needed. Be strict. A profile photo, a team name, a phone number and a tour are almost never needed for the first result.
3. **Shorten the path**, using the questions in "Shorten the path" above: remove, move to the moment it is needed, or let the product fill it in and the person change it afterwards.
4. **Design each empty screen** on the path with the table below and "Empty states" above.
5. **Mark the first result.** When it happens, say so plainly and offer the one next thing worth doing. No confetti.
6. **Walk it again**, capture, count and time it. The first and last screen of each walk are the before and after.

**When there is nothing to sign up for.** A page anyone can open (a library, a catalogue, a docs page) has no account, no fields and no empty state, so counting screens and fields says nothing. The first result is the first useful thing a stranger does with the page, and what stands in the way is what they are assumed to know. In place of steps 1 to 3: open the page as someone who has never seen this kind of thing and list every word, control and step it uses without explaining, up to the first useful action. For each, say it in one line where it is needed, replace it with a plainer word, or leave it because the audience knows it. Count, before and after, how many unexplained things stand before the first action and how far down the screen that action sits at 390 wide. Then go on from step 4. An explanation must not push the first action down the screen; if it does, shorten it or put it beside the action.

| Moment | What it should do |
|---|---|
| Sign-up | Ask for the least that will work. Every field you remove brings more people through. Say why you need anything unusual |
| An empty list or dashboard | Say what will appear here, show what it looks like when full if that helps, and give one button for the first step. Never a blank area or the word "None" |
| A choice the person cannot judge yet | Pick a sensible default and let them change it later. Do not ask a new person to configure something they have not used |
| A permission (notifications, location, contacts) | Ask at the moment the person does something that needs it, and say what they get. Never on the first screen (Apple's Human Interface Guidelines) |
| Something to learn | Teach it at the moment it is needed, on the real screen, in one line. A tour before use is skipped and forgotten |
| Sample content | Offer it if the product is hard to judge empty. Label it as an example and make it easy to clear |
| Several setup steps | Show how many there are and which are done. Let the person leave and come back without losing anything |
| The first result | Confirm it in plain words and point to one next step |

Limits on the edit:

- Never remove something the law, a payment or security requires. If you are unsure whether a field is one of those, keep it and list it.
- Removing a field from sign-up removes a capability from the product's point of view. List every field you plan to remove and get one yes before you start editing.
- Do not add a tour, a checklist panel or a welcome dialog unless the first walk showed people cannot find the first step without one. One or two lines of explanation on the screen itself, beside the thing they explain, are fine.
- Everything postponed must still be reachable later. Say where.

Report the three numbers before and after (screens, fields and a rough time to the first result, said to be an estimate; for a page with nothing to sign up for, the two counts from that paragraph). Under "Does the user need to do anything", list anything postponed that the person must now be asked for somewhere else. In the detail, the files and each field's fate, and the sign-up routes you could not walk (signing in with another service, email steps you could not receive).

## After the change

State the activation rate before, with its range from `funnel.mjs`. Say how many new accounts are needed to see the change you expect (`experiment.mjs plan`). If the traffic cannot support a test in a reasonable time, ship, compare before and after, and say that a before-and-after comparison cannot separate the change from everything else that moved in the same weeks.

## Sources

- Fogg, B. J. (2009). A behavior model for persuasive design. *Proceedings of the 4th International Conference on Persuasive Technology (Persuasive '09)*. https://doi.org/10.1145/1541948.1541999
- Johnson, E. J., & Goldstein, D. (2003). Do defaults save lives? *Science*, 302(5649), 1338-1339. The size of default effects. https://doi.org/10.1126/science.1091721
- Samuelson, W., & Zeckhauser, R. (1988). Status quo bias in decision making. *Journal of Risk and Uncertainty*, 1(1), 7-59. https://doi.org/10.1007/BF00055564
- Nunes, J. C., & Drèze, X. (2006). The endowed progress effect: How artificial advancement increases effort. *Journal of Consumer Research*, 32(4), 504-512. One field study; treat as suggestive. https://doi.org/10.1086/500480
- Iyengar, S. S., & Lepper, M. R. (2000). When choice is demotivating: Can one desire too much of a good thing? *Journal of Personality and Social Psychology*, 79(6), 995-1006. https://doi.org/10.1037/0022-3514.79.6.995
- Scheibehenne, B., Greifeneder, R., & Todd, P. M. (2010). Can there ever be too many options? A meta-analytic review of choice overload. *Journal of Consumer Research*, 37(3), 409-425. The contrary evidence. https://doi.org/10.1086/651235

# Onboarding and activation

The job is to get a new person to the first moment the product does what they came for, by the shortest honest path. It ends with a written first-value moment, the current path to it counted in steps, and specific cuts and changes.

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

## After the change

State the activation rate before, with its range from `funnel.mjs`. Say how many new accounts are needed to see the change you expect (`experiment.mjs plan`). If the traffic cannot support a test in a reasonable time, ship, compare before and after, and say that a before-and-after comparison cannot separate the change from everything else that moved in the same weeks.

## Sources

- Fogg, B. J. (2009). A behavior model for persuasive design. *Proceedings of the 4th International Conference on Persuasive Technology (Persuasive '09)*. https://doi.org/10.1145/1541948.1541999
- Johnson, E. J., & Goldstein, D. (2003). Do defaults save lives? *Science*, 302(5649), 1338-1339. The size of default effects. https://doi.org/10.1126/science.1091721
- Samuelson, W., & Zeckhauser, R. (1988). Status quo bias in decision making. *Journal of Risk and Uncertainty*, 1(1), 7-59. https://doi.org/10.1007/BF00055564
- Nunes, J. C., & Drèze, X. (2006). The endowed progress effect: How artificial advancement increases effort. *Journal of Consumer Research*, 32(4), 504-512. One field study; treat as suggestive. https://doi.org/10.1086/500480
- Iyengar, S. S., & Lepper, M. R. (2000). When choice is demotivating: Can one desire too much of a good thing? *Journal of Personality and Social Psychology*, 79(6), 995-1006. https://doi.org/10.1037/0022-3514.79.6.995
- Scheibehenne, B., Greifeneder, R., & Todd, P. M. (2010). Can there ever be too many options? A meta-analytic review of choice overload. *Journal of Consumer Research*, 37(3), 409-425. The contrary evidence. https://doi.org/10.1086/651235

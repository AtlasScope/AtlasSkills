---
name: go
description: "Use only when the user explicitly invokes /go or $go. Ordinary requests to start, continue or keep going must not activate it. Turns the active project discussion into a substantial, coordinated round of implementation and verification: it recovers the goal from the conversation, chooses the largest coherent body of work it can carry through safely, does it, and reports what was proven. Not for a prompt, advice, a plan or a status update alone."
disable-model-invocation: true
argument-hint: "[what to push on, or nothing to pick up the latest clear goal]"
metadata:
  short-description: Turn the current discussion into verified progress
  author: AtlasScope/atlasskills
---

# Go

The user types `/go`, with or without a few words of steering. Treat the invocation as a request to do the work now. The user should never have to paste a generated prompt back to you.

## Recover the goal

Read any words after the invocation as steering. With no arguments, pick up the latest clear objective in this conversation. Carry forward the user's decisions, constraints, exclusions and corrections. A recent implementation detail may be one piece of a larger goal. Separate the user's goal from speculative ideas in an assistant's proposal. If the user explicitly selected a plan, cover its full scope.

Check the project instructions, existing work, task records and evidence that bear on that goal. Confirm what actually works and which repo owns each change. Reuse the current plan or tracker. If a fresh chat has no clear target, look for one unambiguous active milestone. If choosing would mean guessing between materially different projects or outcomes, ask one focused question.

## Make the brief and start

Build a working brief for yourself with the same specificity you would give a capable team. Identify who benefits, the end-to-end result, what blocks it today, the changes that belong together, what must stay intact, and how to prove success. Share the outcome and immediate direction in a few sentences. Start the first concrete action in the same turn. Only print the full brief if requested.

Choose the largest coherent body of work you can carry through safely. Look across the user journey for connected work that a narrow implementation would miss. Consider setup and discovery, core behavior, interface and accessibility, mobile and desktop, integrations and data, reliability and cost, permission boundaries, testing, rollout and support. Select the areas that affect this outcome. Do not manufacture a task for every category.

For example, if the owner can already run a feature on one machine and wants customers to use it, prioritize the journey from a clean account to a successful result. Find owner-specific assumptions, implement the customer path, handle a realistic failure, and verify it from a clean starting point. Another successful run on the owner's account proves less.

## Carry the work through

- Give each workstream a concrete deliverable and an observable acceptance condition. Identify dependencies and start independent work while slower steps run. Use parallel agents only where permitted and worthwhile, with clear ownership. Coordinate shared writes and respect local build limits.
- Fix causes and integrate the pieces. For interface work use the project's design guidance. Check rendered layouts and real interactions. Include recovery states, not just a successful first run.
- Keep advancing after the first win. Reassess the largest remaining gap against the original outcome after each milestone. If “keep going” would produce another meaningful, authorized improvement toward it, do that now. A blocked dependency pauses only the work that depends on it.
- Use the project's normal review and delivery process. Respect existing approval requirements. Scope and urgency do not authorize new spending, credentials, sensitive access, publication, destructive operations or external commitments. Group consequential decisions with a recommendation and keep independent work moving. Honor narrower instructions such as “local only” or “stop before release.”
- Verify the combined journey. Distinguish fixtures from real accounts, viewport checks from physical devices, and code changes from deployed behavior. Record durable evidence in the existing system when appropriate.

Stop when the selected outcome and explicit commitments are verified, the user stops you, or every useful remaining step depends on a real blocker or decision. Do not turn a milestone into an endless backlog or schedule future runs implicitly.

Report what the user can do now, what you actually proved, and what remains. Include useful links or pictures and call out any consequential assumptions. Keep the report shorter than the work.

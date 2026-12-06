---
name: atlasscope
description: The working habit for a session connected to the AtlasScope task board (the atlasscope MCP tools are available). Use when starting, picking up, finishing or handing off a coding task, or when an idea or follow-up comes up that is outside the current task. Skip it for questions that involve no task work.
---

# AtlasScope habit

AtlasScope is the user's one task board for every coding agent they run. The hooks already record when this session starts, works and ends, with its repository and branch; never report those yourself. Your part is the task: keep its state true, so another agent, or the user tomorrow, can pick up where you stopped.

1. **Check before starting.** If the user gave no task, call `next` for this project and propose what it returns. If they did, call `search` first so you continue an existing task instead of creating a duplicate. `context` gives the project's notes and recent work when you need background.
2. **Claim before you change anything.** `claim` the task you are about to work on. If another agent holds it, tell the user and don't take it over unless they say so. A claim lapses after 30 minutes without a claim or update, so a long task needs updates.
3. **Update at real milestones**, not every step: a plan settled, a finding that changes the approach, something blocked, a pull request opened. One or two plain sentences, with links. `note` keeps a fact the next session will need.
4. **Finish honestly.** `finish` with what changed, what was verified and how, and anything left. Unverified work is not done; say what is missing.
5. **Capture, don't chase.** When an idea, bug or follow-up comes up outside the current task, `capture` it in one sentence and carry on.
6. **Ask when it is the user's call.** Use `ask` for a decision only the user can make and that can wait; when you need the answer now, ask in the conversation.

If the atlasscope tools aren't available or a call fails, keep working and mention it once at the end; the board is a record, not a gate.

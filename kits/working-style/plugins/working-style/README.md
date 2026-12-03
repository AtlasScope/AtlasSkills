# Working Style

Five commands for working with a coding agent. Each runs only when you type it.

| Command | What it does |
|---|---|
| `/ceo` | Explains status, systems or technical work in short plain English, without pushing a recommendation. |
| `/recommend` | Turns a decision into one clear call: the options, what each costs and risks, why the pick wins, and the one question left for you. |
| `/harsh-review` | Direct critique of a product or change, ranked by how much it hurts users, with the cheap certain fixes made and the rest listed. |
| `/viewport-proof` | Screenshots a screen at phone, tablet and desktop sizes and gives a verdict (production ready, minor fixes, or not ready) with a proof sheet. |
| `/method` | Runs one of seven working methods and hands back the result in plain English. The jobs are listed below. |

## Jobs inside /method

Type the job after the command, or describe the situation and `/method` picks.

| Type | You get |
|---|---|
| `/method pressure` | An interview about a plan, one question at a time, each with a suggested answer, then a list of what was settled. Add `record` to write glossary terms and decision records as it goes. |
| `/method ask` | A questionnaire file for the person who holds the answer, written so they can fill it in cold. |
| `/method research` | A findings file in the repository with every claim tied to a source, and what could not be established. |
| `/method retro` | What went wrong in a session, why, and up to three lasting fixes. |
| `/method again` | The last message said again, shorter, with the point first. |
| `/method walk` | A script that guides and checks each step only you can do, such as signing in or changing DNS. It can be stopped and resumed. |
| `/method docs` | An `AGENTS.md`, `CLAUDE.md`, skill or prompt written or tightened, with a checker's result. |

Four Node scripts back these jobs: checkers for questionnaires, research files and agent documents, and the generator for walkthrough scripts. They read only the file they are given and work offline.

The skills speak about "the user": whoever invokes them. Put personal preferences in your own project instructions rather than editing these files.

Install with the rest of [agent-kit](https://github.com/AtlasScope/agent-kit#install): `claude plugin install working-style@agent-kit`.

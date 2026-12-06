// Site-wide settings. Change the headline here only.
export const SITE = {
  name: "AtlasSkills",
  byline: "by AtlasScope",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://www.atlasscope.dev").replace(/\/$/, ""),
  repo: "https://github.com/AtlasScope/atlasskills",
  repoSlug: "AtlasScope/atlasskills",
};

// Chosen 2026-11-09 with the orbit hero. The sentence under it is built in app/page.tsx, because it carries the live counts.
export const HERO = {
  headline: "Give your coding agent better instructions.",
  by: "Free, by AtlasScope. MIT licensed.",
  // One real request and the skill its router picks, shown under the sentence. tests/hero.test.mjs checks it is a
  // routing case in tests/routing/cases.json whose first pick is this skill, and that the router's own row says so.
  example: { router: "/keen", request: "why does my dashboard look like a school project", pick: "keen layout", case: "DS31" },
  // Two more real requests, one for each other router, shown under Install on a tall phone where the screen has room.
  // `pick` is what the routing case expects first: a skill, or a library prompt id shown by its title (`label`).
  // tests/hero.test.mjs holds each one to its routing case, the same as the example above.
  more: [
    { router: "/engineer", request: "I want to build the export feature test-first", pick: "/engineer test-first", label: "engineer test-first", case: "EN06" },
    { router: "/database", request: "the database bill doubled and CPU is high", pick: "PG13", label: "Find the true sources of database waste", case: "DB04" },
  ],
};

// What the Install button copies: one message a person pastes into their agent's chat, in any agent. The agent reads
// the steps for itself at /install.md (lib/markdown.ts builds that page from AGENTS below), so nobody has to say
// which agent they use or open a terminal. The per-agent commands stay on the install page for doing it by hand.
export const INSTALL_MESSAGE = `Install AtlasSkills for me from ${SITE.repo}. Follow the steps for the agent you are at ${SITE.url}/install.md, then tell me what you installed and how to start it.`;

// Install paths per agent. `steps` run in order and Copy copies all of them. AtlasSkills is one plugin, so Claude Code
// and Codex each register the catalog and install it: two lines. `tested` names the CLI and date of the last
// clean-environment run (install, list, update, remove) of these exact steps; null means documented only.
// The 3.0.0 runs installed from a clone of the repository in a clean configuration and then typed commands. `testedScope` narrows the claim when only part was run.
export type Agent = { id: string; label: string; steps: string[]; check: string; tested: string | null; testedScope?: string; cmd: string };
const agent = (a: Omit<Agent, "cmd">): Agent => ({ ...a, cmd: a.steps[0] });
// The plugin's name in the catalog: `claude plugin install atlasskills@atlasscope`.
export const PLUGIN = "atlasskills";
export const AGENTS: Agent[] = [
  agent({ id: "any", label: "Any agent", steps: [`npx skills add ${SITE.repoSlug}`],
    check: "Copies every skill folder into this project’s .agents/skills.",
    tested: "skills 1.10.0, 3 Dec 2026", testedScope: "Copying all 14 skills from a clone was tested" }),
  agent({ id: "claude", label: "Claude Code", steps: [`claude plugin marketplace add ${SITE.repoSlug}`, `claude plugin install ${PLUGIN}@atlasscope`],
    check: "Start a new session and type /keen with what you want. Its first line names the job it picked.",
    tested: "Claude Code 2.1.331, 3 Dec 2026", testedScope: "Installing from a clone and typing each of the 14 commands was tested under the old name, Agent Kit," }),
  agent({ id: "codex", label: "Codex", steps: [`codex plugin marketplace add ${SITE.repoSlug}`, `codex plugin add ${PLUGIN}@atlasscope`],
    check: "Start a new session and type $atlasskills:keen with what you want, or type $ and pick it from the list.",
    tested: "codex-cli 0.172.0, 3 Dec 2026", testedScope: "Installing from a clone and running three of the commands was tested under the old name, Agent Kit," }),
  agent({ id: "cursor", label: "Grok Build", steps: [`npx skills add ${SITE.repoSlug} -a cursor`],
    check: "Copies the skill folders into this project’s .agents/skills. Type /keen in a new chat.",
    tested: "cursor-agent 2026.12.02, 3 Dec 2026", testedScope: "Copying the skills and running two of the commands was tested" }),
  agent({ id: "gemini", label: "Gemini CLI", steps: [`npx skills add ${SITE.repoSlug} -a gemini-cli`], check: "Copies the skill folders into this project.", tested: null }),
  agent({ id: "copilot", label: "GitHub Copilot", steps: [`npx skills add ${SITE.repoSlug} -a github-copilot`], check: "Copies the skill folders into this project.", tested: null }),
];

// The install steps, written for the agent doing the install. The Install button's message (INSTALL_MESSAGE above) sends an agent here. Each section is one agent's commands, straight from AGENTS.
const INSTALL_SECTIONS: [string, string, string][] = [
  ["claude", "Claude Code", "You are Claude Code if you are Anthropic's coding agent, in a terminal, the desktop app or an editor."],
  ["codex", "Codex", "You are Codex if you are OpenAI's coding agent, in its app, its CLI or an editor."],
  ["cursor", "Grok Build (formerly Cursor)", "You are Grok Build if you are the agent inside the Grok Build editor (called Cursor until November 2026), its CLI or the cursor-agent CLI."],
  ["any", "Any other agent", "Use this if none of the sections above is you."],
];
export function installMd() {
  const block = (steps: string[]) => ["```sh", ...steps, "```"].join("\n");
  return [
    "# Install AtlasSkills", "",
    `AtlasSkills is a free, MIT-licensed plugin of skills for AI coding agents: ${SITE.repo}. It is one plugin; every command in it runs only when the person types it. This page is written for the agent doing the install.`, "",
    "## How to use this page", "",
    "1. Find the one section below for the agent you are. Do not run commands from any other section.",
    "2. Run its commands in order, in a terminal, from the person's project folder.",
    "3. If a command needs approval or a choice, ask the person. Do not add flags to skip a prompt.",
    "4. When you finish, tell the person in plain words: what was installed, anything that failed and why, and how to start it.",
    "5. If you cannot run commands here, give the person the commands for their agent and say where to paste them.", "",
    "These commands only add AtlasSkills' skills. Nothing on this page asks you to change other settings, read private files or send anything anywhere.", "",
    ...INSTALL_SECTIONS.flatMap(([id, label, who]) => {
      const a = AGENTS.find((x) => x.id === id)!;
      const untested = a.tested ? "" : id === "any" ? "These steps have not been tested since AtlasSkills became one plugin. If one fails, say so and show the person the error."
        : `These steps have not been tested with ${a.label} since AtlasSkills became one plugin. If one fails, say so and use the steps under "Any other agent".`;
      return [`## ${label}`, "", who, "", block(a.steps), "", `Then tell the person: ${a.check}`, untested, ""];
    }),
  ].join("\n").replace(/\n{3,}/g, "\n\n");
}

export const authEnabled = () => Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
export const dbEnabled = () => Boolean(process.env.DATABASE_URL);

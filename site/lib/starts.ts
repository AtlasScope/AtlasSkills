// Best starting points: one recommended entry for each common job, in the words a visitor would
// use, with alternatives and when to choose them. Each card answers the same four questions in the
// same order. "changes" must agree with the entry's own mode (see tests/starts.test.mjs).
export type Change = "no" | "asks" | "docs" | "test" | "yes";
export type Start = {
  slug: string;
  job: string;        // the visitor's words
  pick: string;       // entry id
  useWhen: string;
  youGet: string;
  requires: string;
  changes: Change;
  alts: { id: string; when: string }[];
};

export const CHANGES: Record<Change, string> = {
  no: "No. It only reads and reports.",
  asks: "Not until you approve. It reports first.",
  docs: "Not your code. It may add terms to GLOSSARY.md as you talk, and offers to record decisions.",
  test: "Only a test that shows the problem. It asks before fixing.",
  yes: "Yes. Review what it changed before you keep it.",
};

export const STARTS: Start[] = [
  {
    slug: "fix-a-bug",
    job: "Fix a bug",
    pick: "EC01",
    useWhen: "Something is broken or slow, and you can describe what you see.",
    youGet: "The cause, with the file and line that show it. Ask for a fix and it starts with a test that fails on the bug, then fixes and checks it. For a bug that keeps coming back, type /engineer hunt.",
    requires: "Agent Kit installed.",
    changes: "asks",
    alts: [
      { id: "M03", when: "The same kind of bug keeps coming back. Plain prompt, nothing to install." },
      { id: "RX06", when: "Quick fixes keep failing and you want the steps in order, with nothing to install." },
    ],
  },
  {
    slug: "improve-a-page",
    job: "Make a page look and work better",
    pick: "RX02",
    useWhen: "A screen feels off, whether or not you can say why.",
    youGet: "What is wrong and why, three versions of the weakest part to choose from, and the tidy-up after, each step checked in a browser.",
    requires: "Agent Kit installed.",
    changes: "asks",
    alts: [
      { id: "RC03", when: "You can't say what's wrong yet and want the worst problems found first." },
      { id: "RC08", when: "It's fine on a laptop but not on a phone." },
    ],
  },
  {
    slug: "check-database-data",
    job: "Check that database numbers are right",
    pick: "RDBR01",
    useWhen: "A figure looks wrong, or you need proof before you trust it.",
    youGet: "Figures rebuilt from their sources, each disagreement explained, and how much data it affects.",
    requires: "The repository and read-only access to the database.",
    changes: "asks",
    alts: [
      { id: "EC35", when: "You have a different database problem and want the agent to pick the prompt." },
      { id: "PG02", when: "Everything passes its checks but still looks wrong." },
    ],
  },
  {
    slug: "review-architecture",
    job: "Make the code easier to change",
    pick: "A03",
    useWhen: "Small changes take too long, or the agent keeps getting lost in the code.",
    youGet: "The layers of code you could delete, each with the evidence that nothing needs it.",
    requires: "Nothing. Paste it into any agent.",
    changes: "no",
    alts: [
      { id: "M12", when: "You already know the area and want it simplified." },
    ],
  },
  {
    slug: "plan-a-feature",
    job: "Plan a feature before building it",
    pick: "M07",
    useWhen: "You know what you want but haven’t written down what done looks like.",
    youGet: "A short spec: outcome, scope, what’s left out, how to check it, and where to stop.",
    requires: "Nothing. Paste it into any agent.",
    changes: "yes",
    alts: [
      { id: "EC39", when: "The plan is still open and you want to be asked questions. Type /method pressure." },
      { id: "M09", when: "There are several ways to build it and you want them compared." },
    ],
  },
  {
    slug: "improve-copy",
    job: "Improve the words in an app",
    pick: "UI083",
    useWhen: "Text reads stiff, wordy or machine-written, in a file or pasted in.",
    youGet: "The text rewritten to say the same thing plainly. Labels, errors and empty screens inside an interface go to /keen words.",
    requires: "Agent Kit installed.",
    changes: "yes",
    alts: [],
  },
  {
    slug: "check-accessibility",
    job: "Check accessibility",
    pick: "RX03",
    useWhen: "Before you ship a screen, to catch missing labels, focus and contrast problems.",
    youGet: "Four steps, one per message. /keen audit is the accessibility step: it measures contrast, control sizes, names and headings against WCAG 2.2 and changes nothing. Run it by itself if a report is all you want.",
    requires: "Agent Kit installed.",
    changes: "asks",
    alts: [
      { id: "RX09", when: "People can use it but get lost. Checks usability, not code rules." },
    ],
  },
  {
    slug: "ship-safely",
    job: "Ship a change safely",
    pick: "EC41",
    useWhen: "A change or pull request is about to merge.",
    youGet: "Whether the change can go out and what it could break, from what git, the lockfiles and the workflow files show. Type /shipshape ready.",
    requires: "Agent Kit installed.",
    changes: "asks",
    alts: [
      { id: "RX10", when: "The change is large and you want every check in order, one step per message." },
      { id: "G02", when: "The change includes a database migration or new permissions." },
      { id: "RC07", when: "It's a user interface change and you want a browser check too." },
    ],
  },
];

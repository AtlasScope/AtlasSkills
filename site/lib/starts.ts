// Start here on the Prompts page: one place to start for each of the four jobs most people arrive with, in the
// words a visitor would use. `pick` is an entry id (tests/starts.test.mjs checks it exists and is listed).
export type Start = {
  slug: string;    // also the anchor on /prompts, so old links (/prompts#fix-a-bug) land on the card
  job: string;     // the visitor's words
  pick: string;    // entry id
  useWhen: string;
};

export const STARTS: Start[] = [
  {
    slug: "fix-a-bug",
    job: "Fix a bug",
    pick: "EC01",
    useWhen: "Something is broken or slow, and you can describe what you see.",
  },
  {
    slug: "improve-a-page",
    job: "Make a page look and work better",
    pick: "RX02",
    useWhen: "A screen feels off, whether or not you can say why.",
  },
  {
    slug: "check-database-data",
    job: "Check that database numbers are right",
    pick: "RDBR01",
    useWhen: "A figure looks wrong, or you need proof before you trust it.",
  },
  {
    slug: "plan-a-feature",
    job: "Plan a feature before building it",
    pick: "M07",
    useWhen: "You know what you want but haven’t written down what done looks like.",
  },
];

// Anchors the old index had for its starting points; they still land on Start here.
export const RETIRED_STARTS = ["starting-points", "review-architecture", "improve-copy", "check-accessibility", "ship-safely"];

// Search benchmark cases, shared by search.test.mjs (the site and MCP search) and palette.test.mjs. Each query
// lists the results that genuinely answer it; "s:" marks a skill, anything else is a listed prompt's slug.
export const PLAIN = [
  ["my app is slow", ["slowest-journeys-end-to-end", "it-got-slow"]],
  ["the page looks cramped on a phone", ["feels-right-on-a-phone", "s:keen"]],
  ["numbers in the database are wrong", ["is-the-data-actually-right-rdbr01", "where-did-this-number-come-from", "s:database"]],
  ["check accessibility", ["pre-ship-check", "get-a-page-ready-for-launch", "s:keen"]],
  ["write better error messages", ["s:keen", "s:write"]],
  ["review my pull request", ["shipshape", "s:shipshape", "walk-me-through-what-changed-before-i-merge", "s:harsh-review", "before-you-ship-a-change"]],
  ["plan a new feature", ["spec-without-the-interview", "method", "s:method"]],
  ["code is too complicated", ["layers-that-dont-earn-their-keep", "s:engineer", "deepen-modules-simplify-interfaces"]],
  ["security holes", ["outside-input-reaching-sensitive-actions", "security-checks-that-fail-open"]],
  ["tests pass but bugs still ship", ["what-the-tests-really-prove"]],
  ["deploy broke production", ["ship-or-recover-safely-rdbr05", "why-production-might-not-match-main"]],
  ["landing page", ["new-landing-page"]],
  ["make it look less like AI", ["it-looks-ai-generated"]],
  ["duplicate data in the database", ["two-systems-that-disagree", "find-where-records-silently-change-identity", "s:database"]],
  ["is this migration safe", ["database-changes-during-a-deploy", "ship-or-recover-safely-rdbr05"]],
  ["animations feel janky", ["fix-motion-that-feels-off", "s:motion", "motion-fix"]],
  ["the fonts look wrong", ["s:keen", "type-and-color-system-from-scratch"]],
  ["make the buttons clearer", ["s:keen", "s:write"]],
  ["database is too expensive", ["reduce-postgresql-resource-cost-rdbr04", "find-the-true-sources-of-database-waste", "what-breaks-at-ten-times-the-size"]],
  ["production doesn't match main", ["why-production-might-not-match-main", "settings-that-differ-in-production"]],
  ["memory leak", ["memory-that-keeps-growing"]],
  // Keen: an original direction, built alternatives compared side by side, and a screen made better.
  ["compare design alternatives", ["s:keen", "fix-a-screen-that-feels-off"]],
  ["compare alternatives of my interface", ["s:keen", "fix-a-screen-that-feels-off"]],
  ["make my page look better", ["s:keen", "fix-a-screen-that-feels-off", "this-page-kind-of-stinks", "hierarchy-fix-in-an-hour"]],
  ["an original design direction", ["s:keen", "design-a-new-screen-or-product"]],
  // Engineer: what a change reaches, and proof that a fix worked.
  ["what will this change break", ["s:engineer", "engineer", "who-notices-this-change", "walk-me-through-what-changed-before-i-merge", "before-you-ship-a-change", "s:shipshape", "shipshape"]],
  ["prove the fix worked", ["check-it-independently", "reproduce-measure-prove", "s:engineer", "engineer"]],
  // Database: figures that disagree.
  ["two reports show different totals", ["two-systems-that-disagree", "meaning-drift-across-the-stack", "find-data-that-is-internally-consistent-but-wrong", "the-numbers-look-wrong", "s:database", "database"]],
  ["why does this total not match", ["the-numbers-look-wrong", "where-did-this-number-come-from", "find-data-that-is-internally-consistent-but-wrong", "missing-vs-zero-vs-stale", "is-the-data-actually-right-rdbr01", "s:database", "database"]],
];

// Vague or misleading: the answer should be a router or the broad starting point, not a random match.
export const VAGUE = [
  ["it doesn't work", ["engineer", "s:engineer", "a-bug-you-cant-explain"]],
  ["make it better", ["s:keen", "engineer", "s:engineer", "this-page-kind-of-stinks"]],
  ["help", ["engineer", "s:engineer", "s:keen", "s:recommend", "recommend"]],
  ["something is off with the data", ["is-the-data-actually-right-rdbr01", "s:database", "database", "make-this-database-easier-to-trust-and-operate", "find-data-that-is-internally-consistent-but-wrong"]],
  ["fast", ["slowest-journeys-end-to-end", "s:engineer", "engineer"]],
  ["bad design", ["s:keen", "this-page-kind-of-stinks"]],
  ["ai", ["it-looks-ai-generated", "s:write", "write"]],
  ["fix", ["engineer", "s:engineer", "s:keen", "a-bug-you-cant-explain", "fix-a-screen-that-feels-off"]],
  ["page looks bad", ["this-page-kind-of-stinks", "s:keen"]],
];

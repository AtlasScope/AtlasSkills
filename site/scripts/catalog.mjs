// How the site presents the one AtlasSkills plugin: its commands grouped by what they are for, and where the
// addresses of pages that no longer exist now lead. build-content.mjs checks every name here against plugin/skills,
// so a new skill gets a group when it is added and a redirect never points at a page that is not there.

// Every skill in plugin/skills, exactly once, in the order the site lists them. `id` is the section's anchor on
// /skills (/skills#design); `title` matches the group name library.json gives that group's command entries.
export const GROUPS = [
  { id: "design", title: "Design", line: "Design jobs with proof you can look at, a live page for choosing a look, interface motion measured in a real browser, and a screen judged across sizes.",
    skills: ["keen", "studio", "motion", "viewport-proof"] },
  { id: "writing", title: "Writing", line: "Checks, tightens or rewrites prose, with numbers before and after and a check that every fact survived.",
    skills: ["write"] },
  { id: "product", title: "Product", line: "Why navigation, links, Back or page structure feel wrong, and whether people start, reach the product’s value, come back and pay.",
    skills: ["experience", "traction"] },
  { id: "engineering", title: "Engineering", line: "Understands and fixes difficult code with evidence, investigates PostgreSQL read-only, and says whether a change is ready and a release is live.",
    skills: ["engineer", "database", "shipshape"] },
  { id: "methods", title: "Working methods", line: "Plain-English explanations, a straight recommendation, direct critique with bounded fixes, and seven working methods from challenging a plan to a retrospective.",
    skills: ["ceo", "recommend", "harsh-review", "method"] },
];

// AtlasSkills was five plugins until 3.0.0. Each one's page leads to the group on /skills that holds its commands.
export const FORMER_KITS = {
  "design-kit": "design",
  "motion-kit": "design",
  "engineering-kit": "engineering",
  "experience-architecture": "product",
  "working-style": "methods",
};

// Skills that once had a page at /skills/<name>, from git history, and the page that now does the closest job:
// a current skill's name, or a path. Four became jobs of /experience, /fix-writing became /write, the two setup
// commands went away with the settings they changed, and the rest were skills by other authors or earlier AtlasSkills
// skills folded into a command.
export const FORMER_SKILLS = {
  diagnose: "experience", rethink: "experience", verify: "experience", walkthrough: "experience",
  "fix-writing": "write", "stop-slop": "write", "writing-for-agents": "write",
  "design-setup": "/install", "engineering-setup": "/install",
  design: "keen", "break-ui": "keen", "emil-design-eng": "keen", hallmark: "keen", prototype: "keen", "refactoring-ui": "keen",
  "top-design": "keen", "ios-hig-design": "keen", "mobile-native": "keen", "swiftui-pro": "keen", "oklch-skill": "keen",
  "color-expert": "keen", "web-typography": "keen", "ux-heuristics": "keen", "steve-jobs-design-review": "keen",
  "design-everyday-things": "keen", "ux-writing": "keen", cro: "keen", "pick-ui-library": "keen", "ask-sonner": "keen",
  "palette-builder": "studio",
  animate: "motion", "animate-expo": "motion", "animation-performance": "motion", "animation-vocabulary": "motion",
  "apple-design": "motion", "find-animation-opportunities": "motion", "improve-animations": "motion",
  microinteractions: "motion", "review-animations": "motion",
  copywriting: "traction", "product-marketing": "traction", "improve-retention": "traction", "hooked-ux": "traction", "lean-ux": "traction",
  "codebase-design": "engineer", "improve-codebase-architecture": "engineer", "domain-modeling": "engineer",
  "diagnosing-bugs": "engineer", tdd: "engineer", "write-swift": "engineer",
  "grill-me": "method", "grill-with-docs": "method", grilling: "method", research: "method", retro: "method",
  "to-questionnaire": "method", "wait-what": "method", wizard: "method",
};

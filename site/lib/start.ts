// The /start guide. Eight steps take one small project, a reading list saved in the browser, from no agent to a
// public address: one file, no packages, no database, no API keys. Five lessons then build on the same app.
// Steps and lessons share one shape and one page (components/guide/GuidePage.tsx). Keep each body to a sentence or
// two; the page shows the action, what success looks like, and what to do when it goes wrong.
//
// Status: written against the official download and sign-up pages on 9 Nov 2026. Not yet tested with a first-time
// user; TESTED stays null until it is.
export const TESTED: string | null = null;

export type Action = { kind: "copy"; label: string; text: string } | { kind: "link"; label: string; href: string };
export type Step = {
  slug: string;
  title: string;
  goal: string;               // one line, on the hub card
  body: string;               // one or two sentences
  actions: Action[];
  expect: string;             // what success looks like
  wrong: [string, string][];  // [what you see, what to do]
};

export const REQUEST =
  "In this folder, make a reading-list web app as a single index.html file, with no build step and no packages. I can add a book with its title and author, mark it as read, and delete it. Save the list in the browser's localStorage so it survives a refresh. When you're done, tell me how to open it in my browser.";

// The desktop app's Code tab has no /plugin command, so the agent runs the CLI for the reader.
// The CLI and the app read the same settings, so a user-scope install shows up in both.
export const INSTALL =
  "Add the AtlasSkills plugin marketplace and install AtlasSkills for my user account by running `claude plugin marketplace add AtlasScope/atlasskills` and then `claude plugin install atlasskills@atlasscope`. If the claude command isn't available, stop and tell me.";

export const IMPROVE = "/keen the reading list feels cramped on my phone";

export const FEATURE =
  "Add a search box above the list that filters books by title or author as I type. Keep everything in index.html. Tell me how to check it works.";

const copy = (label: string, text: string): Action => ({ kind: "copy", label, text });
const link = (label: string, href: string): Action => ({ kind: "link", label, href });

export const STEPS: Step[] = [
  {
    slug: "choose",
    title: "Pick your agent",
    goal: "The coding agent you’ll use throughout.",
    body: "A coding agent reads and changes the files in a folder for you. This guide uses the Claude app, which needs a paid plan; any agent you already use works too.",
    actions: [link("Download the Claude app", "https://claude.ai/download")],
    expect: "The app opens, you’re signed in, and you can see Code.",
    wrong: [["It asks you to upgrade.", "Code needs a paid plan. Choose one, or use an agent you already pay for."]],
  },
  {
    slug: "prepare",
    title: "Set up GitHub and Vercel",
    goal: "Two free accounts that save and publish your app.",
    body: "GitHub keeps every version of your files, and Vercel puts them on the web. GitHub Desktop does the saving with buttons, so you never need a terminal.",
    actions: [
      link("Create a GitHub account", "https://github.com/signup"),
      link("Download GitHub Desktop", "https://desktop.github.com/download/"),
      link("Sign up for Vercel", "https://vercel.com/signup"),
    ],
    expect: "GitHub Desktop shows you signed in. On Vercel you chose Hobby and Continue with GitHub.",
    wrong: [
      ["Vercel asks for a team name or a card.", "Choose Hobby, the free plan. It needs no card."],
      ["GitHub Desktop asks you to sign in again.", "Choose Sign in to GitHub.com and finish in the browser."],
    ],
  },
  {
    slug: "create",
    title: "Make the app",
    goal: "Ask the agent for a reading-list app.",
    body: "In GitHub Desktop, choose File, New repository, and create one called reading-list. Open that folder in the Claude app’s Code, paste the request, and allow the file it wants to create.",
    actions: [copy("Copy the request", REQUEST)],
    expect: "An index.html appears. Open it, add a book and refresh: the book is still there.",
    wrong: [
      ["It made several files, or a package.json.", "Reply: “Keep it to one index.html with no build step and no packages.”"],
      ["The book disappears on refresh.", "Reply: “Save the list in localStorage and load it when the page opens.”"],
    ],
  },
  {
    slug: "improve",
    title: "Improve it with AtlasSkills",
    goal: "Install AtlasSkills and fix one thing with /keen.",
    body: "Paste the install request and allow its two commands. Then start a new session, make the browser as narrow as a phone, and send the /keen request.",
    actions: [copy("Copy the install request", INSTALL), copy("Copy the /keen request", IMPROVE)],
    expect: "/keen names the job it picked, and at phone width the list has more room.",
    wrong: [
      ["/keen isn’t recognized.", "Start a new session in the reading-list folder. Skills load when a session starts."],
      ["The claude command isn’t available.", "Choose + next to the prompt box, then Add plugins, and add AtlasSkills there."],
    ],
  },
  {
    slug: "save",
    title: "Save it to GitHub",
    goal: "Commit your files and publish them.",
    body: "In GitHub Desktop, type a short summary, choose Commit to main, then Publish repository. Never put a password or key in a file: commits keep it for good.",
    actions: [],
    expect: "View on GitHub shows index.html and your summary.",
    wrong: [["You committed something by mistake.", "In History, right-click the commit and choose Revert changes in commit."]],
  },
  {
    slug: "deploy",
    title: "Put it on the web",
    goal: "Import the repository into Vercel.",
    body: "On Vercel, import reading-list and choose Deploy. There’s nothing to set up.",
    actions: [link("Open Vercel’s import page", "https://vercel.com/new")],
    expect: "In about a minute you get an address ending in .vercel.app, showing your list.",
    wrong: [
      ["It shows 404: NOT_FOUND.", "index.html must sit at the top of the repository, not in a folder."],
      ["Vercel can’t see the repository.", "Choose Adjust GitHub App Permissions and allow reading-list."],
    ],
  },
  {
    slug: "verify",
    title: "Check the live app",
    goal: "Open it on your phone.",
    body: "Add a book on your phone, then open the same address on your computer. The book isn’t there: each browser keeps its own list.",
    actions: [],
    expect: "It works on your phone, and you know why each device has its own list.",
    wrong: [["The phone shows an old version.", "Close the tab and open the address again."]],
  },
  {
    slug: "repeat",
    title: "Make a change on your own",
    goal: "Ask, check, commit, push: the whole loop.",
    body: "Send the request, check the result in your browser, then Commit and Push origin in GitHub Desktop. Vercel publishes every push.",
    actions: [copy("Copy the feature request", FEATURE)],
    expect: "A minute after you push, the live app has a search box.",
    wrong: [["The live site didn’t change.", "Check that you chose Push origin. Vercel’s Deployments tab lists each deploy."]],
  },
];

// Five lessons on the same app: one idea and one thing to try each.
export const LESSONS: Step[] = [
  {
    slug: "agents",
    title: "What a coding agent does",
    goal: "It reads your files, then changes them.",
    body: "An agent knows your project only through its files. Ask it to explain before you ask it to change anything.",
    actions: [copy("Copy the request", "Explain what index.html does, section by section, in plain words. Don't change any files.")],
    expect: "A plain tour of the file, and no changed files in GitHub Desktop.",
    wrong: [["It edited the file anyway.", "Discard the change in GitHub Desktop and ask again."]],
  },
  {
    slug: "asking",
    title: "How to ask for a change",
    goal: "What to change, what to keep, how you’ll know.",
    body: "Agents fill gaps with guesses. Ask for one change at a time, and say what to leave alone and how you’ll know it’s done.",
    actions: [copy("Copy the request", "In index.html, show how many books are still unread above the list, for example \"3 to read\". Don't change anything else. It's done when the number updates as I add, mark and delete books.")],
    expect: "One new line above the list that follows as you add, mark and delete. Nothing else changed.",
    wrong: [["It changed more than you asked.", "Reply: “Undo everything except the unread count.”"]],
  },
  {
    slug: "prompts",
    title: "What a prompt is",
    goal: "Text you paste in. Good ones ask for proof.",
    body: "AtlasSkills’ prompts say what to check, what evidence to bring back and what not to touch, so you can verify the answer yourself.",
    actions: [copy("Copy the prompt", "Find where the reading list can lose data or show the wrong thing. Try: refreshing, having the app open in two tabs, a very long title, an empty title, and deleting the last book. For each case give the steps, what you expected, what happened, and the line in index.html responsible. Don't fix anything yet.")],
    expect: "A list of cases with steps you can repeat. Try one yourself.",
    wrong: [["It fixed things without being asked.", "Reply: “Undo the changes and just report.”"]],
  },
  {
    slug: "skills",
    title: "When a skill helps",
    goal: "Expert instructions for one kind of job.",
    body: "A skill like /keen brings the checks you’d otherwise type every time. Use one when a job has known pitfalls, not for a one-line edit.",
    actions: [copy("Copy the request", "/keen write a friendlier message for when the reading list has no books yet")],
    expect: "/keen names the job it picked. With no books, the list says what to do first.",
    wrong: [["/keen isn’t recognized.", "Install AtlasSkills (step 4), then start a new session."]],
  },
  {
    slug: "checking",
    title: "How to check a change",
    goal: "“Done” isn’t proof. Check it yourself.",
    body: "Ask how you’ll check a change before the agent makes it. Then look at what changed, try it, and make sure the rest still works.",
    actions: [copy("Copy the request", "I want a button that sorts the list by title. Before you change anything, tell me exactly how I'll check it works, including at phone width. Then make the change and list what changed in which file.")],
    expect: "A checklist first, then the change. Run the checklist before you commit.",
    wrong: [["Something that worked is now broken.", "Don’t commit. Discard the changes, or ask the agent to fix only that."]],
  },
];

// Both guides, as the pages and hub read them.
export const GUIDES = {
  start: { items: STEPS, base: "/start", noun: "Step", store: "start" },
  learn: { items: LESSONS, base: "/learn", noun: "Lesson", store: "learn" },
} as const;
export type GuideKey = keyof typeof GUIDES;

export const stepIndex = (slug: string) => STEPS.findIndex((s) => s.slug === slug);
export const lessonIndex = (slug: string) => LESSONS.findIndex((l) => l.slug === slug);

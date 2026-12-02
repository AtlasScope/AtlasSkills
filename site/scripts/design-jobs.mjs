// Design commands on the site are grouped by the job they do, not by who wrote them. The author stays on each
// card ("By Impeccable") and on its page. Every design command in library/library.json must be listed here
// exactly once; build-content fails otherwise, so a new command gets a job when it is added.
export const DESIGN_JOBS = [
  ["Start here", "One-time setup, and the commands that suggest where to begin.",
    ["UI106", "UI100", "UI001", "UI002", "UI025", "UI026", "UI027"]],
  ["Plan and build screens", "Work out how a screen should work, then build it or try versions.",
    ["UI003", "UI004", "UI005", "UI051", "UI054", "UI023", "UI024", "UI075", "UI076", "UI082", "UI032"]],
  ["Review and test", "Find what's wrong before people do: usability, accessibility, craft and broken states.",
    ["UI006", "UI007", "UI029", "UI052", "UI074", "UI031", "UI081"]],
  ["Polish and refine", "Make a working screen feel finished: louder, quieter, simpler or sturdier.",
    ["UI008", "UI009", "UI010", "UI011", "UI012", "UI013", "UI018", "UI019", "UI053", "UI021", "UI022"]],
  ["Type, colour and layout", "Fonts, colour systems, contrast and spacing.",
    ["UI109", "UI016", "UI015", "UI017"]],
  ["Motion", "Plan, build, review and fix anything that moves.",
    ["UI101", "UI102", "UI103", "UI104", "UI105", "UI014"]],
  ["Words in the product", "Clear interface text, and finding and removing signs of AI writing.",
    ["UI020", "UI083", "UI084", "UI092", "UI093", "UI094", "UI095", "UI096", "UI097", "UI098", "UI099", "UI085", "UI086", "UI087", "UI088", "UI089", "UI090"]],
  ["Art and media", "Posters, brand styling, generative art and GIFs.",
    ["UI077", "UI078", "UI079", "UI080"]],
];
// Job pages this list used to have. Their addresses redirect to the design commands index (build-content.mjs).
export const FORMER_JOBS = ["Growth and onboarding", "Native apps", "Libraries, art and media"];

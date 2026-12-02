/* What the studio knows about the project. Fill in what you found; each studio's part is described in references/<studio>.md. */
const PROJECT={
  id:'',                               // a steady id for this studio, e.g. 'acme/checkout-button'; saved choices are kept under it
  name:'Your project',                 // shown in the title and the spec
  noun:'main button',                  // what is being designed: 'install button', 'checkout button'
  measured:false,                      // true when the values in `today` were measured from the project
  startName:'',                        // first starting point; default 'Today' when measured, else 'Simple start'
  brand:['Blue',255,.17,.64],          // [plain name, oklch hue, chroma, lightness] of today's button colour
  pageBg:'',                           // the project's page background, e.g. '#000000'; adds a "Your page" background and starts there
  column:0,                            // width in px of the content column the button sits in on a computer; 0 means 440
  font:'',                             // CSS font-family of today's button; adds a "Your project's" lettering choice
  fontCss:'',                          // optional @font-face or @import CSS so that font loads here
  labels:['Get started','Continue','Try it free','Start now'], // words to offer: 'text' or ['text','why it fits']; first is today's
  subs:[],                             // optional second-line choices: 'text' or ['text','why']
  action:{copy:'',done:'Done',nextLine:'',nextSteps:[],cta:''}, // copy: text put on the clipboard; done: the word shown after; cta: the next step's button
  choices:{noun:'option',items:[]},    // a choice the button can carry: items are [name, colour, letter, one-line description]; none drops those steps
  secondary:[],                        // quieter actions that can sit beside it, e.g. ['Preview','Learn more']
  system:[],                           // how the project's buttons are built today, in plain sentences; the spec passes them on as context, never as limits
  specRules:'Honour reduced motion.',  // sentence after "Build the ... to this spec."
  afterNote:'',                        // one plain sentence about what happens after pressing, e.g. 'The prompt is never shown.'
  dropSteps:[],                        // step ids to leave out: 'motion','split','confirm','menu'
  today:{},                            // measured values, keyed as references/button.md lists (shape, h, rr, material, label, wt, font, hover, press ...)
  sources:{},                          // optional, per key in today: how it was found when not measured in the running page, e.g. {h:'read from the stylesheet'}
  context:{},                          // the project's own words for the example page: {eyebrow, headline, body, links:[], secondary, field, placeholder, hint, rows:[[title, detail, tag]], code}
  palette:{},                          // for the Palette studio; see references/palette.md
  type:{},                             // for the Typography studio; see references/type.md
  surface:{},                          // for the Surface studio; see references/surface.md
  spacing:{},                          // for the Spacing studio; see references/spacing.md
  motion:{},                           // for the Motion studio; see references/motion.md
  icons:{},                            // for the Icons studio; see references/icons.md
  inputs:{},                           // for the Inputs studio (fields and forms); see references/inputs.md
  selection:{},                        // for the Selection studio (checkboxes, radios, switches, chips, segments); see references/selection.md
  cards:{},                            // for the Cards studio (cards and lists); see references/cards.md
  navigation:{},                       // for the Navigation studio; see references/navigation.md
  overlays:{},                         // for the Overlays studio (dialogs, sheets, menus, popovers, tooltips); see references/overlays.md
  feedback:{},                         // for the Feedback studio (messages, progress, loading and empty states); see references/feedback.md
  data:{},                             // for the Data studio (tables, numbers and charts); see references/data.md
  layout:{},                           // for the Layout studio (page structure and grids); see references/layout.md
  imagery:{}                           // for the Imagery studio (pictures, backgrounds and atmosphere); see references/imagery.md
};

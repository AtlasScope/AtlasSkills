# Measuring structure: `ea reach`, `ea task`, `ea names`, `ea diff`

Four commands that count what would otherwise be estimated. Each reads an app root (mapped in memory) or a `model.json` saved by `ea map`, prints plain text, and takes `--json`. They write nothing, start nothing and never use the network. Bad input exits 2 with the reason on stderr.

Every report ends with **Could not see**. Read it before quoting a number: a count is a floor on what is connected, and a claim that something is missing is only as good as that list is short.

## `ea reach [root|model.json] [--entry /path] [--crawl crawl.json]`

Answers "is it reachable, and how far away is it?"

- **Depth**: the fewest clicks from the entry point to each page, with the file and line of the link that first reaches it. Persistent navigation counts as a link on every page its layout covers.
- **Not reached**: pages no chain of readable links leads to. With unread links in the app this is a lead; the report lists the unread expressions that may reach each page. With none it is a fact.
- **Dead ends**: reached pages that link to no other page. A page with form fields may move on in code; the report says when it has fields.
- **Single way in**: pages one other page links to and no persistent navigation does. Removing or hiding that one link cuts the page off.

`--entry` names the starting page (default `/`; repeat or comma-separate for several, such as a signed-in home). A concrete URL such as `/orders/42` matches its page shape. `--crawl` takes the `crawl.json` from `ea crawl` and marks each unreached page as visited or not at runtime, which settles most leads.

## `ea task [root|model.json] --path /a,/b,/c | --to /c [--from /a] [--before root|model.json [--before-path ...]]`

Answers "what does this job cost?" for one path through the product.

- **Steps**: moves from one page to the next. Each shows the link that makes the move, or `NO LINK IN SOURCE` when the source does not connect the two pages.
- **Choices**: the different destinations offered on each page being left, split into the page's own and persistent navigation. It measures how much there is to rule out.
- **Fields**: form controls written in each page's own files. Hidden inputs and submit buttons are left out.

`--path` names the pages in order. `--to` measures the shortest route the links allow. `--before` measures the same task on an earlier map and prints the change; add `--before-path` when the old route went through different pages.

## `ea names [root|model.json]`

Answers "do we call one thing by one name?"

- **One page, several names**: navigation labels for the same page that differ, and a page heading that shares no word with the label that leads to it.
- **One name, several pages**: the same link text leading to different pages.
- **Link text that varies** inside pages is listed separately, because "View all orders" beside "Orders" is usually fine.

Names are compared as text, ignoring capitals and surrounding arrows. Whether two names read as two places is the judgment the list is for.

## `ea diff <before> <after> [--mapping mapping.json] [--entry /path] [--ci]`

Answers "what did the restructure change?" Each side is an app root or a saved `model.json`.

It prints a before and after table (pages, depth, unreached pages, dead ends, single ways in, links to nothing, navigation destinations, naming conflicts, unread links), then pages added and removed, pages that became unreachable or reachable, pages that moved further from or closer to the entry point, new and fixed links to nothing, navigation destinations added and removed, and navigation labels that changed.

`--mapping` takes the mapping file `ea migrate` reads, so a moved page is followed to its new address and a removed page with no decision is flagged. `--ci` exits 1 when there is a regression: a page that lost its way in, a new page nothing links to, a new dead end, a new link to nothing, or a removed page the mapping does not account for.

Keep the before map: `ea map . --out <out>/before` on the old revision, before the change starts.

## What the scan cannot see

- Links whose destination is built while the app runs (menus from data, search results, `href={item.url}`). They are listed with file and line. The scan does resolve URL helper functions, an object of route builders (`routes.about()`), nav arrays (including a list a function returns or builds, and one put together from other lists with a spread or concat), a prefix a caller passes to a component (`base="/learn"`), and a name given one path in the same file. A builder that calls another function, or a link whose address is a property of an item (`href: item.href` in a list built in code), stays unread. A menu with such a part is listed under Could not see on every page that shows it, and a depth behind it is printed as "at most N".
- Whether a shared component is rendered. A link in a file is counted on every page that imports that file, directly or through other files.
- Links shown only to some roles or in some states, and where a form goes when submitted.
- Pages that take a value in the URL are one shape each. Whether every record is linked is not known.
- Fields rendered by a library component are counted by the component's name (`<Select>`, `<TextField>`) and marked. A field inside a loop or condition counts once.
- Menus, dialogs and steps inside one page.

When a number will carry a decision, confirm it in the running app: `ea crawl` for reach, a journey for a task path.

When the unread links outnumber the pages, or a large share of the pages come back "not reached", the app builds its links in code the scan cannot follow. Depth and reach are then too low to quote, even as a floor worth reporting: say so, and use `ea crawl` (with `--crawl` on `ea reach`) or the code for the pages that matter.

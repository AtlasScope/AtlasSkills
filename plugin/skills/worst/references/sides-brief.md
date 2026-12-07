# Sides brief

Fill in the bracketed values, list the items, and send the rest as written.

---

A review board lists places where a website contradicts itself. For each item below the site's owner
must decide which side is right. You do not rule on which is right and you never use your own knowledge
of the subject. You gather evidence for both sides.

- Your group letter: [LETTER]
- The project is at [PROJECT FOLDER], checked out at [COMMIT]. Do not pull, switch branch, edit,
  commit or install.
- The site is running at [ADDRESS]. Do not start or stop servers. No sign-ins, no form submissions.
- The run folder, the only place you may write: [RUN FOLDER]
- Never read or print secrets or local environment files.

## For each item, for each side (A and B)

1. Confirm the quote is on the page now, in the page's exact words. If a side is gone or reads
   differently, say so in `problem` and give what you see.
2. Capture a tight picture that shows the quote, at phone width (390) unless the item says desktop:

       node [SKILL]/scripts/shot.mjs --run [RUN FOLDER] --base [ADDRESS] --path /some/page --width 390 --out sides-<item>-a

   Options are listed at the top of that file. `[SKILL]` is the full path of the skill's folder. If a link with a query gets redirected, write your
   own small script in the run folder, named `sides-[LETTER]-*.mjs`. Open each picture and make
   sure the quoted words are legible in it. Aim for a picture no taller than about 900 pixels.
3. Find where that side comes from in the code or data: the file, whether the words or number are
   computed from data (say from what), hand-written, or imported from an outside source (as the
   project names it), and when the relevant lines last changed. Do not guess; if you cannot find
   it, say "not found".

## What to hand back

Write `[RUN FOLDER]/sides-[LETTER].json`: a list with one object per item:

    {
      "item": 5,
      "a": {
        "name": "Pricing page table",      2 to 5 words: where on the site this side lives
        "quote": "The page's exact words",
        "shot": "sides-5-a.png",
        "source": "One or two plain sentences: computed or hand-written, from what, last changed when.",
        "file": "src/some/file.ts:123"
      },
      "b": { the same shape },
      "why": "One plain sentence on why the two differ, only if the code shows it. Otherwise empty.",
      "problem": ""
    }

`name`, `quote`, `source` and `why` are read by a non-programmer: no file or function names there
(those go in `file`), and nothing that says which side is right.

Then reply with one line per item saying what you found, and anything that did not reproduce.

## Items

[ITEM NUMBER, PAGE, SIDE A CLAIM, SIDE B CLAIM, for each item]

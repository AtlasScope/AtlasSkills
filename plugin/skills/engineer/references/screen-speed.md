# Screen speed

Use this when a screen feels slow, a tap takes a moment to answer, or things jump while it loads. The job makes the screen feel fast: the main thing appears sooner, taps get an answer at once, and nothing jumps. It edits files and measures before and after. Under a read-only request, do steps 1 and 2 only and report, building and measuring in a throwaway copy or the project's isolated worktree, as Authority in SKILL.md says.

## The idea

People do not experience speed in milliseconds. They experience three things: how long they stare at nothing, whether the screen answers when they touch it, and whether things move under their finger. Research on response times has been steady for decades: under a tenth of a second feels instant, under a second keeps a train of thought, and after ten seconds attention is gone (Nielsen). This reference works on what the person sees. When the cause is a slow server, a slow query or a large shared script, measure it and switch to the diagnosis in `diagnosis.md`; for PostgreSQL, name `/database`.

## Steps

1. **Measure before**, on a production build of the product (built and started the way it is deployed), never the development server, which is slower in ways customers never see. Load the screen fresh at 390 wide as a touch device, three times, and keep the middle result of each number. Use the same conditions for every run, before and after, and write them down. If the tool can slow the connection and processor, use about 1.6 megabits a second down, 150 milliseconds of delay and a processor slowed four times, the usual stand-in for a mid-range phone. Take one capture at 1, 2 and 3 seconds so the user can see what the wait looks like. If you cannot measure, say so now and treat everything after as unproven.

   How to read each number in the page: Largest Contentful Paint and Cumulative Layout Shift come from the browser's performance observer, with entry types `largest-contentful-paint` and `layout-shift`, each asked for with `buffered: true`. Interaction to Next Paint needs a real press: start an observer for the `event` type with a duration threshold of 16, press the screen's main control (a harmless one if the main control sends, pays or deletes), and take the longest duration reported. A page nobody pressed has no such number; do not report 0.
2. **Find what the wait is made of.** List what loads before the main thing appears: pictures and their sizes, fonts, scripts, and requests for data. Note anything large, anything that blocks, and anything loaded that this screen does not use.
3. **Fix in the order below**, starting with whichever number is worst.
4. **Measure after**, the same way, three times, and report the middle result.

## The three numbers

From Google's Core Web Vitals. "Good" is the published threshold.

| Number | What a person feels | Good |
|---|---|---|
| Largest Contentful Paint | How long until the main thing on the screen appears | 2.5 seconds or less |
| Interaction to Next Paint | How long the page takes to react to a tap | 200 milliseconds or less |
| Cumulative Layout Shift | How much things jump around while loading | 0.1 or less |

## Fixes

**The main thing appears late.**
- Serve pictures at the size they are shown, in a modern format, and load the ones below the first screen only when they are near. The main picture loads first and is never delayed.
- Show the page's structure and text at once and let data fill in, in place of a blank screen or one large spinner.
- Load only the fonts and weights the screen uses, and show text in a stand-in font while they arrive.
- Move anything the first screen does not need until after it has appeared.

**Taps feel slow.**
- Every press shows something within a tenth of a second: a pressed state, a spinner on the button, the new row appearing.
- Where an action nearly always succeeds, show the result at once and correct it in the rare case it fails, with a clear message.
- Break up long work so the page can still respond while it runs.
- A wait of more than a second shows that work is happening. More than ten seconds shows progress and can be cancelled.

**Things jump.**
- Every picture, video, advert and embedded frame has its space reserved before it loads.
- A placeholder is the same size as what replaces it.
- Nothing is inserted above what the person is reading. New content arrives below, or behind a "show new" control.
- The stand-in font is close in width to the real one, so text does not reflow when it arrives.

## Limits

- The screen must look the same when it has finished loading. This changes when things appear, not what appears, apart from the feedback a wait needs: a pressed state, progress, a way to cancel. Showing a result before it is confirmed changes what happens when it fails, so name it before doing it.
- A wait that is designed (an opening sequence, a deliberate hold, a staged reveal) is not slowness. Leave it, measure up to the moment the main thing is readable, and say that the sequence adds its own time on top.
- Never show made-up content to seem fast. A placeholder is a shape, not a fake number.
- Stay on this screen and what it loads. If the real cause is elsewhere (a slow request, a large shared script), report it with the measurement as the next thing to diagnose.
- A number from this computer on a fast connection is not what a customer on a phone gets. Say which conditions you measured under.

## Report

Lead with the three numbers before and after, each with what it means the first time it appears ("the main picture now appears in 1.8 seconds, down from 4.1"). The captures at 2 seconds before and after are the proof. On the AtlasScope page, the measured numbers are the claims, written into the bundle as a hand-made browser-check source (`page.md`), and the captures support them. Under the details, each fix and the conditions of the measurement. Under what remains unverified: real devices, real networks, and anything fixed without being measured.

# Vocabulary: from what someone saw to what it is called

Read this when the user describes an effect without its name ("the bouncy thing", "like on iPhone when you pull too far", "that thing Stripe does") or asks what something is called. People describe what they felt. Find the row, give the name, say in one sentence what is really happening, then write the spec line for their case and name the pattern or reference that builds it.

When two rows fit, ask which with the difference in plain words ("does it overshoot and come back, or just slow to a stop?"). Never guess between a spring and a curve: they are built differently.

A name is a handle for searching and for talking to other people. The job the motion does ([judgment.md](judgment.md)) still decides whether it should exist.

## How it settles

| They say | It is called | What is happening | Build from |
|---|---|---|---|
| "bouncy", "springy", "it overshoots and comes back", "jelly" | **Spring with bounce** (underdamped spring) | Position follows a simulated spring that passes its target and settles. No fixed duration | [values.md](values.md) springs; `spring.mjs` |
| "smooth, no bounce, but still feels alive", "like iOS" | **Critically damped spring** (a "smooth" spring) | A spring tuned to arrive without overshoot. Keeps the finger's speed when let go | [gestures.md](gestures.md) |
| "starts fast then slows", "eases in to place", "decelerates" | **Ease-out** (deceleration curve) | Most of the distance is covered early. The default for things arriving | [values.md](values.md) curves |
| "starts slow then speeds off", "accelerates away" | **Ease-in** (acceleration curve) | Slow start, fast finish. Only for things leaving the screen for good | [values.md](values.md) |
| "slow, fast, slow", "glides between two places" | **Ease-in-out** | Symmetric curve for something moving between two on-screen positions | [values.md](values.md) |
| "robotic", "mechanical", "constant speed" | **Linear** | Equal distance each frame. Right for spinners, progress and colour; wrong for movement | [judgment.md](judgment.md) |
| "it snaps", "no animation, just changes" | **Cut** (instant change) | No in-between frames. Often the right answer for something used a hundred times a day | [judgment.md](judgment.md) |
| "pops", "pops in", "grows out of the button" | **Scale-in from origin** | Opacity plus a small scale (about 0.95 to 1) with the transform origin set at the trigger | [patterns.md](patterns.md) popover |
| "wobbles", "shakes its head", "no-no" | **Shake** | A short side-to-side keyframe run, three or four swings, on a rejected input | [patterns.md](patterns.md) form validation |
| "squishes when I press it", "pushes in" | **Press scale** (press feedback) | Scale to about 0.97 on press down, back on release, started in the same frame as the press | [patterns.md](patterns.md) button press |

## How things enter and leave

| They say | It is called | What is happening | Build from |
|---|---|---|---|
| "fades in" | **Fade** (opacity transition) | Opacity 0 to 1. The safe reduced-motion stand-in for almost anything | [accessibility.md](accessibility.md) |
| "fades and slides up a bit", "floats in" | **Fade-up** (fade plus small translate) | Opacity with 8 to 16 pixels of travel. Overused on scroll; see reveal below | [patterns.md](patterns.md) |
| "one after another", "cascades", "like dominoes" | **Stagger** | The same animation on a list of items, each delayed a few hundredths of a second after the last | [choreography.md](choreography.md) |
| "the leaving one fades while the new one comes in" | **Crossfade** | Two elements in one place, one fading out as the other fades in | [patterns.md](patterns.md) tabs, number changes |
| "it won't animate out", "it just disappears when closed" | **Exit animation** (and why it is missing) | The element was removed before its leaving animation could run. Needs the element kept until the animation ends | [web.md](web.md), [react.md](react.md) |
| "slides in from the side", "panel", "drawer" | **Slide-over / drawer** | Translate from off-screen along one axis | [patterns.md](patterns.md) drawer |
| "comes up from the bottom and I can drag it down" | **Bottom sheet** | A panel tied to the finger, with snap points and a throw-to-dismiss | [gestures.md](gestures.md), [patterns.md](patterns.md) |
| "the background dims" | **Scrim** (backdrop fade) | A dark layer fading in behind a dialog or sheet | [patterns.md](patterns.md) dialog |
| "wipes across", "is revealed like a curtain" | **Clip reveal** (mask or `clip-path` reveal) | The visible area grows; the content does not move | [performance.md](performance.md) |
| "letters appear one at a time", "typing effect" | **Typewriter**, or per-character stagger | Text revealed a character or word at a time. Hard on screen readers and slow readers; rarely worth it | [accessibility.md](accessibility.md) |
| "draws itself", "the line traces the logo" | **Stroke draw** (path drawing) | An SVG outline's dash offset animates from the path's length to zero | [patterns.md](patterns.md) |

## How one thing becomes another

| They say | It is called | What is happening | Build from |
|---|---|---|---|
| "the card grows into the page", "the photo flies into place", "hero transition" | **Shared element transition** | One element appears to travel and resize from its place in the first view to its place in the second | [patterns.md](patterns.md) shared element |
| "it morphs", "the button turns into the form" | **Morph** (container transform) | A shared element transition where the shape and contents also change | [patterns.md](patterns.md) |
| "things slide out of the way", "the list closes the gap", "reorders smoothly" | **Layout animation** (FLIP: first, last, invert, play) | Measure where each item was and where it is now, then animate the difference with transform | [react.md](react.md), [patterns.md](patterns.md) list |
| "the whole page slides to the next", "pages transition like an app" | **Page transition** (View Transitions on the web) | The browser snapshots the old and new page and animates between them | [web.md](web.md), [patterns.md](patterns.md) page changes |
| "the highlight slides from tab to tab", "the pill follows my selection" | **Sliding indicator** (shared layout indicator) | One highlight element moves between items; it is a shared element in miniature | [patterns.md](patterns.md) tabs |
| "the number rolls", "counts up", "digits spin like an odometer" | **Number roll** (ticker) or **count-up** | Digits translate vertically per place, or the value steps through intermediate numbers | [patterns.md](patterns.md) number changes |
| "icon turns into another icon", "hamburger becomes an X" | **Icon morph** | Two states of one icon with their strokes animated between positions | No entry; [web.md](web.md) has the tools |
| "it opens up", "expands in place", "accordion" | **Height expand** (disclosure) | A container's height animates between closed and its content's height | [patterns.md](patterns.md) accordion |
| "flips over like a card" | **Flip** (3D rotate) | Rotation about the vertical or horizontal axis with perspective, the back face hidden | No entry; [web.md](web.md) has the tools |

## Touch and scroll

| They say | It is called | What is happening | Build from |
|---|---|---|---|
| "stretchy when I pull too far", "bounces at the end of the list" | **Rubber-banding** (overscroll resistance) | Past the edge, content moves a shrinking fraction of the finger's distance, then springs back | [gestures.md](gestures.md) |
| "it keeps going when I let go", "I can throw it" | **Momentum** (inertia, fling) | On release the element continues at the finger's velocity and decays | [gestures.md](gestures.md) |
| "it clicks into place", "stops on each card" | **Snapping** (scroll snap, snap points) | Scrolling or dragging ends on the nearest defined stop | [web.md](web.md), [gestures.md](gestures.md) |
| "pull down to refresh" | **Pull-to-refresh** | A drag past a threshold triggers a reload, with resistance before it and a spinner after | [gestures.md](gestures.md) |
| "swipe the row away", "swipe to delete" | **Swipe action** (swipe to dismiss) | A horizontal drag on a row past a threshold commits an action; short of it, the row springs back | [gestures.md](gestures.md) |
| "the background moves slower than the front" | **Parallax** | Layers translate at different rates as the page scrolls. A common cause of motion sickness | [accessibility.md](accessibility.md) |
| "things appear as I scroll down" | **Scroll reveal** (scroll-triggered entrance) | An entrance animation that starts when an element comes into view, once | [patterns.md](patterns.md) reveal on scroll |
| "it animates as I scroll, and backwards when I scroll up" | **Scroll-linked animation** (scrubbing) | Progress is tied to scroll position, not time | [patterns.md](patterns.md) scroll-linked |
| "the header shrinks", "it sticks then changes" | **Collapsing header** (scroll-driven header) | A scroll-linked change of a sticky bar's height, opacity or title size | [patterns.md](patterns.md) scroll-linked |
| "it stays put while the rest scrolls, then lets go" | **Pinning** (sticky section) | An element fixed for a stretch of scroll while content beside or inside it changes | [choreography.md](choreography.md) |
| "it tilts toward my mouse", "follows the cursor" | **Pointer tilt / magnetic hover** | Transform driven by pointer position. Decoration; does nothing on touch | [judgment.md](judgment.md) |

## Waiting and attention

| They say | It is called | What is happening | Build from |
|---|---|---|---|
| "grey boxes where the content will be" | **Skeleton** (placeholder) | Shapes matching the coming layout, shown while it loads | [patterns.md](patterns.md) loading |
| "the grey boxes have a shine moving across" | **Shimmer** | A gradient sweeping across a skeleton. One sweep at a time, slow | [patterns.md](patterns.md) loading |
| "spinning circle" | **Spinner** (indeterminate progress) | Constant rotation, linear | [patterns.md](patterns.md) loading |
| "it gently grows and shrinks", "breathing", "glowing dot" | **Pulse** | A slow loop of scale or opacity. Draws the eye for as long as it runs, so it must stop | [judgment.md](judgment.md) |
| "it shows the change before the server answers" | **Optimistic update** | The interface commits the change at once and reverses it if the request fails | [patterns.md](patterns.md) optimistic updates |
| "confetti", "a little celebration" | **Celebration** (success moment) | A one-time expressive animation after real work is finished | [patterns.md](patterns.md) success |
| "a ripple spreads from where I tapped" | **Ripple** (touch ripple) | A circle expanding from the touch point. Android's standard press feedback | No entry; Android draws it |
| "the little message slides in at the corner and goes away" | **Toast** (snackbar on Android) | A short-lived message entering from an edge and leaving by itself | [patterns.md](patterns.md) toast |

## When motion goes wrong

| They say | It is called | What is happening | Fix from |
|---|---|---|---|
| "stutters", "choppy", "laggy" | **Dropped frames** (jank) | Work per frame exceeds the frame budget, so frames are skipped | [performance.md](performance.md) |
| "things jump when the page loads" | **Layout shift** | Content changes size after it is drawn and pushes what is below it | [performance.md](performance.md) |
| "it flashes", "flickers for a split second" | **Flash of wrong state** | The first frame shows the end state, or an unstyled one, before the animation's start state applies | [performance.md](performance.md) symptoms |
| "it restarts from the beginning if I click twice" | **Non-interruptible animation** | Keyframes restart from their first frame; a transition or spring would continue from where it is | [gestures.md](gestures.md), rule 6 in SKILL.md |
| "it feels slow", "I'm waiting for it" | **Blocking animation** | Input is ignored until the animation ends, or the duration is long for how often it is seen | [judgment.md](judgment.md), [values.md](values.md) |
| "it makes me dizzy" | **Vestibular trigger** | Large movement, parallax, zoom or spin across much of the screen | [accessibility.md](accessibility.md) |
| "the text is blurry while it moves" | **Sub-pixel or scaled text** | Text animated with scale, or on a layer drawn at the wrong size | [performance.md](performance.md) |

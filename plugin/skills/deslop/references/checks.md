# What to check

Use the smallest check that could change the edit. Match the build, record, scroll, state, font loading and viewport before and after. Use safe local data. Follow project and user rules about browser access and screenshots. Keep comparisons private.

## Inspect a web screen

From the skill folder, run the command that answers the question. Each prints an expression. Evaluate that output unchanged in the open page with the available browser tool. Do this before any full-page capture, which can change the viewport. If the tool can't evaluate it, check the same things by hand. For native apps use the platform inspector.

| Question | Command |
| --- | --- |
| Which words repeat, which edges compete, and what appears on hover? | `node scripts/inspect.mjs 'main'` with a selector matching one region |
| Did a change crowd a control, weaken contrast, lose a label or introduce scrolling? | `node scripts/measure.mjs` |
| Is the page relying on the same treatment everywhere? | `node scripts/fingerprint.mjs` for broader changes to visual character |
| Does a complete item fit and can the person reach its action? | `node scripts/frame.mjs 'article' 'article button'` with meaningful selectors |
| Did touch, zoom, fields or fixed bars break on a phone? | `node scripts/phone.mjs` in touch mode |

`inspect` lists viewport coordinates in CSS pixels, exact duplicate text blocks by location, thin borders and separators, and control styles. It samples up to 24 per list. Narrow the selector if truncated. Scroll the target into view. Move the pointer away, then onto the control, then away again and Tab to it. Compare the actual states. Check child links, generated lines, clipping, shadows and overlays visually. An element can have multiple edges or be covered. Similar sentences with different wording require reading. A repeat can be helpful.

Count complete items only when the deciding detail is visible. Check apparent obstructions by operating the actual control. Never substitute a style count for an assessment of taste or a hit test for a working action.

## A portable comparison

When permitted, take the same viewport or fixed crop as two PNGs at the same scale. Include the changed detail and the context needed to judge it. Check sensitive data before sharing. From the skill folder, use absolute paths to a private output directory in place of the sample paths below.

```sh
node scripts/compare.mjs before.png after.png 'The price and its terms fit together' 'A second heading separates the fee from its condition.' 'The condition now sits beside the fee.' > comparison.html
```

Check the command succeeded. The file embeds both images and works offline. Link it with a short result. Show a second size only when it tells a different story. If images are unavailable or disallowed, give the concrete change and say which checks you could perform.

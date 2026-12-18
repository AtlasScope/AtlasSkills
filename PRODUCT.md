# Product

<!-- impeccable:product-schema 1 -->

## Platform

Web, installable Agent Skills / CLI plugins and public read-only MCP. [atlasscope.dev](https://www.atlasscope.dev).

## Users

People who know the outcome they want but not how to ask a coding agent, from first-time builders to experienced developers. Returning users can save and share collections.

## Product Purpose

Build beyond what you know. AtlasSkills by AtlasScope gives AI-native builders access to the creative and technical capabilities of an experienced product team. A person can find a useful prompt, install a capability, or ask for an outcome in plain language and get excellent work without mastering a vocabulary of commands.

## Positioning

Free, open, agent-agnostic and useful immediately. Envision explores design directions through working pages. Studio refines a chosen page. Deslop simplifies a design worth keeping. Keen remains available for existing workflows while its jobs move into focused skills. Engineer and Database should bring the same depth to professional investigation and implementation. Skills perform work; prompts stand alone; recipes combine capabilities; a local workspace makes the work tangible.

## What It Is Today

One installable plugin of original skills (design, motion, writing, product, engineering and working methods), a standalone prompt/recipe library, a public Next.js site, optional accounts and collections, and read-only MCP retrieval. Keen includes its creative kernel and local compare/revise/apply workspace. Actual capabilities, names, counts and versions come from manifests, skill files and library source, not this document.

## What's Next

Grow original capabilities around the existing Keen workspace, with shared evidence and safe acceptance. Develop Engineer and Database into substantive, source-backed instruments; validate them on real work. Expand prompts and recipes where they provide distinct value. Every shipped skill is now original, with the authors of the retired borrowed skills credited. The intended distribution direction is one simple install. Research prototypes are not shipped functionality. Current priorities and research live separately in the existing Keen/product and website Spaces, which are ChatGPT Spaces used only from ChatGPT; Claude agents cannot open them.

## Key Decisions

- Public access: all library content remains readable and copyable without sign-in. Accounts add sync and sharing, not a gate.
- Public MCP stays read-only, rate-limited, capped and disableable. The website, its accounts and its MCP server are built and run from AtlasScope/AtlasScopeSite.
- One coherent local workspace; reuse its contracts instead of inventing a new runtime for every skill. Product skills and prompts must work for people outside this repository.
- Router behavior is opt-in where supported; do not hijack ordinary chat. Respect existing installation and command compatibility.

## Operating Context

People arrive from search, a shared link or their agent and want to act quickly. The site, Markdown twins and MCP serve the same source content. Public IDs, install commands, copy payloads and credit records are contracts. A first-time user's path should get them to a working result, not teach unnecessary setup.

## Capabilities and Constraints

Build site content from `library/library.json`, shipped skill files, manifests and credits. Keep standalone exports and shipped generated references reproducible. Never claim a provider install, test or benchmark that was not demonstrated. Keep borrowed licenses and named sources.

## Brand Commitments

AtlasScope is the company, and the name of its own product, a task board for coding agents developed separately. AtlasSkills is its free plugin of skills. Plain, specific language; no invented proof or patronizing developer jargon. The logo and its rules are in [the brand spec](design/atlasscope/SPEC.md); the website's visual direction lives with the website.

## Product Principles

Make it easy to find, understand, copy or install the right thing. Build capabilities with judgment, not scripts of compulsory steps. Retain evidence that changes a decision; remove overlapping or weak work. Make complex engineering feel effortless. Preserve user agency and truthful feedback.

## Accessibility & Inclusion

Keyboard and touch access, visible focus, readable contrast, responsive layouts, reduced motion and useful fallbacks. Verify on real devices when device behavior matters.

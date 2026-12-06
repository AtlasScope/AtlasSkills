# AtlasSkills site

The public library at [www.atlasscope.dev](https://www.atlasscope.dev): one page per prompt, skill, and problem, a markdown twin for the library index and item pages, search files for crawlers, an eight-step beginner guide, optional accounts, Vercel Web Analytics, and a read-only MCP server. Next.js App Router on Vercel.

## Run and test

```sh
cd site
npm ci
npm run dev        # builds content/generated.json from the repo, then starts Next.js
npm run typecheck  # TypeScript check (requires content/generated.json)
npm test           # unit tests for copy, hero, install, search, and starting points
npm run build      # builds content/generated.json and runs next build
npx playwright install chromium && npm run smoke   # shared public server + isolated account fixture server
npm run lab        # local graphics lab (development only)
```

For a targeted smoke suite, run `node --test tests/smoke/install.smoke.mjs` against a built app. `SMOKE_URL` and `SMOKE_ACCOUNT_URL` can point to existing servers; the latter must be a long-lived sample-data server, not production or a serverless preview.

Everything is read from the repo at build time by `scripts/build-content.mjs`: `library/library.json`, the plugin manifest at `plugin/.claude-plugin/plugin.json`, and every `plugin/skills/*/SKILL.md`. `scripts/catalog.mjs` holds the groups the skills are listed under and where the addresses of removed kit and skill pages now lead. Edit those, not `site/content/generated.json`, to change what a page says. The build stops if two pages would get the same URL.

The homepage headline and install payloads live in `lib/site.ts`; preserve the shared Home/Install handoff in `components/install-choice.ts`. See the root [site contract](../DESIGN-CONTRACT.md).

Home and Install share the Horizon stage (`app/(stage)/`, `components/stage/`, `components/horizon/`). See the Horizon README, PRODUCTION.md and SOURCES.md for the live renderer, historical imagery provenance, map generation and static fallbacks. The earlier procedural orbit and its lab remain available for graphics development.

## Pages

| URL | What it is |
|---|---|
| `/` | Shared cinematic stage with the Install handoff. |
| `/install` | Agent-specific install commands, test status, and next steps. |
| `/start`, `/start/<step>` | Eight-step guide from no coding agent to a deployed reading-list app (untested with first-time users). |
| `/learn/<lesson>` | Five short lessons after the first app; `/learn` redirects to `/start#lessons`. |
| `/prompts`, `/prompts/<slug>` | Hub, area pages, and one page per library entry. Old IDs (`/prompts/A01`) redirect. |
| `/skills`, `/skills/<name>` | Every skill in the plugin, grouped by what it is for, with its full `SKILL.md` and install commands. `/kits` and the old skill addresses redirect here. |
| `/fix`, `/fix/<problem>` | Symptom pages that list the prompts to try first. |
| `/index.md`, `/prompts.md`, `/skills.md`, `/fix.md`, and `/<section>/<slug>.md` | Markdown twins of the library index and item pages, for agents. |
| `/llms.txt`, `/llms-full.txt`, `/sitemap.xml`, `/robots.txt` | Search and AI crawler files. Every crawler is allowed. |
| `/mcp`, `/mcp-setup` | Public read-only MCP server and its setup page. |
| `/about`, `/privacy`, `/terms` | About AtlasScope, plus draft Privacy (`5 Dec 2026`) and Terms (`10 Nov 2026`) pages. |
| `/account`, `/collections/<id>` | Starred items and collections (needs Clerk and Neon). |

Library pages are static. Clerk's middleware (`proxy.ts`) runs only on `/account`, `/collections`, `/sign-in`, and `/api`.

## Accounts

Without Clerk keys, the site builds and runs with accounts hidden. To turn them on, install Clerk and Neon from the Vercel Marketplace on this project; they set:

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
- `DATABASE_URL`

Then create the tables once: `vercel env pull .env.local && npm run db:migrate`. The schema is `db/schema.sql`, and rerunning it is safe.

Sign-in methods (GitHub, Google, email code) are switched on in the Clerk dashboard, not in code.

## Return visits

`/api/visit` records page views in Neon `page_views` (time, random visitor id, path without query, country, referrer host) so weekly and monthly unique and returning visitors can be counted; Vercel Web Analytics only tells visitors apart within a day. The rules are in `lib/visits.ts` and described on `/privacy`: the `ak_vid` id is set by default outside the EU, EEA, UK and Switzerland, only after a yes on the banner inside them (or when the country is unknown), and never with "Do not track me", a banner no, Global Privacy Control or a bot. It records only on the production deployment; previews and local servers answer without storing anything. Rows older than 13 months are pruned as views come in. Apply the table with `npm run db:migrate` before deploying the code that writes to it.

## MCP server limits

The server at `/mcp` is public and read-only. Four limits keep a runaway client from costing money:

1. **Per-visitor rate limit:** a Vercel Firewall rule on `/mcp` (rate limit, 60 requests per minute per IP, then 429). The server also keeps a rough per-instance limit (`MCP_PER_MINUTE`, default 60) as a backstop.
2. **Daily cap:** `MCP_DAILY_CAP` calls per UTC day across everyone (default 20000), counted in Neon `mcp_usage`. Past it, calls get an error until midnight UTC.
3. **Off switch:** set the Edge Config item `mcp_enabled` to `false` and the server stops within about 10 seconds, with no redeploy. Needs an Edge Config store connected to the project (`EDGE_CONFIG`). `MCP_ENABLED=false` does the same with a redeploy.
4. **Alerts:** at 50%, 80%, and 100% of the daily cap, the server logs a warning and posts to the configured Slack or Discord incoming webhook. Use production `MCP_BACKGROUND_WEBHOOK` for the 50% informational notice and `MCP_INBOX_WEBHOOK` for the 80% and 100% notices that need attention. If either variable is unset, its thresholds still use `MCP_ALERT_WEBHOOK`. A rejected or ambiguous delivery is logged without the URL and never retried to a second channel. Verify each new webhook with a labelled configuration test and confirm its message in the destination before retiring the legacy route. Vercel spend alerts run at 50%, 75%, and 100% of the team budget with auto-pause off, because auto-pause would stop every project on the team.

## Vercel project settings

- Root directory: `site`. Framework: Next.js. Keep "Include files outside the root directory" on, since the content build reads `library/` and `plugin/`.
- Domain: `atlasscope.dev` redirects to `www.atlasscope.dev`, so pages use `https://www.atlasscope.dev` as their canonical URL. If the redirect is flipped to the bare domain, set `NEXT_PUBLIC_SITE_URL=https://atlasscope.dev`.

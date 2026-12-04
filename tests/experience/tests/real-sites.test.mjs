// Fixes from running the toolkit on real Next.js sites: false alarms a real stack produces that the planted
// fixtures do not (no browser needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { crawlFindings } from '../../../plugin/skills/experience/scripts/lib/browser.mjs';
import { analyzeLog } from '../../../plugin/skills/experience/scripts/lib/transitions.mjs';
import { redirectsAndGuards } from '../../../plugin/skills/experience/scripts/lib/routes.mjs';
import { checkRefs } from '../../../plugin/skills/experience/scripts/lib/refs.mjs';

const EA = path.resolve('../../plugin/skills/experience/scripts/ea.mjs');
const snap = (p, extra = {}) => ({ url: p, path: p.split('?')[0], search: p.includes('?') ? '?' + p.split('?')[1] : '', hash: '', title: extra.h1 || '', h1: null, historyLength: 2, history: { push: 0, replace: 0, pop: 0 }, doc: 'd1', scrollY: 0, dialogs: [], tabs: [], pressed: [], fields: [], regions: [], navVisible: true, focus: { tag: 'h1' }, contentType: 'text/html', ...extra });
const page = (p, extra) => ({ requested: p, final: p, status: 200, redirects: [], snapshot: snap(p, extra) });
const app = (files) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ea-real-')); for (const [f, body] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), body); } return dir; };

test('a headers() rule is not paired with a rewrite further down next.config', () => {
  const dir = app({ 'next.config.ts': `export default {
  async redirects() { return [{ source: "/old", destination: "/new", permanent: true }]; },
  async headers() { return [{ source: "/:path*", has: [{ type: "host", value: "x" }], headers: [{ key: "X-Robots-Tag", value: "noindex" }] }]; },
  async rewrites() { return { beforeFiles: [{ source: "/index.md", destination: "/md/index" }] }; },
};` });
  const { redirects } = redirectsAndGuards(dir, [path.join(dir, 'next.config.ts')]);
  assert.deepEqual(redirects.map((r) => `${r.kind} ${r.from} ${r.to}`), ['redirect /old /new', 'rewrite /index.md /md/index']);
});

test('a sign-in redirect that names the page to return to keeps the destination', () => {
  const dir = app({ 'app/account/page.tsx': `export default async function Account() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in?redirect_url=/account");
  return null;
}` });
  const { guards } = redirectsAndGuards(dir, [path.join(dir, 'app/account/page.tsx')]);
  assert.equal(guards.length, 1);
  assert.equal(guards[0].preservesDestination, true);
  // the same parameter at runtime, in a crawl and in a journey
  const crawled = [{ requested: '/account', final: '/sign-in?redirect_url=%2Faccount', status: 200, redirects: ['/account'], snapshot: snap('/sign-in?redirect_url=%2Faccount') }];
  assert.ok(!crawlFindings(crawled, 'desktop').some((f) => f.type === 'deep-link-loss'));
  const log = { runs: [{ journey: 'signed-out', viewport: 'desktop', steps: [{ i: 0, type: 'goto', desc: 'goto /account', requested: '/account', snapshot: snap('/sign-in?return_to=%2Faccount') }] }] };
  assert.ok(!analyzeLog(log).anomalies.some((x) => x.type === 'deep-link-loss'));
  const bare = { runs: [{ journey: 'signed-out', viewport: 'desktop', steps: [{ i: 0, type: 'goto', desc: 'goto /account', requested: '/account', snapshot: snap('/sign-in') }] }] };
  assert.ok(analyzeLog(bare).anomalies.some((x) => x.type === 'deep-link-loss'), 'a bare sign-in page is still reported');
});

test('a crawl does not expect the footer to mark the current page, or call header and footer links duplicates', () => {
  const header = { region: 'header#0', links: [{ text: 'Start', href: '/start', current: true }, { text: 'Prompts', href: '/prompts' }, { text: 'Skills', href: '/skills' }] };
  const footer = { region: 'footer#4', links: [{ text: 'Start', href: '/start' }, { text: 'Prompts', href: '/prompts' }, { text: 'Skills', href: '/skills' }] };
  const f = crawlFindings([page('/start', { regions: [header, footer] })], 'desktop');
  assert.ok(!f.some((x) => x.type === 'active-state-mismatch'), 'footer');
  assert.ok(!f.some((x) => x.type === 'duplicate-nav'), 'header and footer');
  // two real navigation systems that disagree are still reported
  const side = { region: 'aside#2', links: [{ text: 'Start', href: '/start' }, { text: 'Prompts', href: '/prompts' }, { text: 'Skills', href: '/skills' }] };
  const g = crawlFindings([page('/start', { regions: [header, side] })], 'desktop');
  assert.ok(g.some((x) => x.type === 'active-state-mismatch'));
  assert.ok(g.some((x) => x.type === 'duplicate-nav'));
});

test('links to a section of a page are not menu labels to compare with its heading', () => {
  const toc = { region: 'nav:On this page', links: [{ text: 'Who makes it', href: '/about#who' }, { text: 'How to contribute', href: '/about#contribute' }, { text: 'Words', href: '/about#words' }] };
  const f = crawlFindings([page('/about', { h1: 'About the library', regions: [toc] })], 'desktop');
  assert.ok(!f.some((x) => x.type === 'nav-label-mismatch'));
});

test('a phone layout with a menu button is not a page with no navigation', () => {
  const step = (extra) => ({ runs: [{ journey: 'phone', viewport: 'mobile', steps: [{ i: 0, type: 'goto', desc: 'goto /home', requested: '/home', snapshot: snap('/home', { navVisible: false, ...extra }) }] }] });
  assert.ok(!analyzeLog(step({ navToggle: { name: 'Open menu', expanded: 'false' } })).anomalies.some((x) => x.type === 'no-visible-nav'));
  assert.ok(analyzeLog(step({ navToggle: null })).anomalies.some((x) => x.type === 'no-visible-nav'), 'no menu button and no navigation is still reported');
});

test('a cold open of another page is not compared with the page the journey was on', () => {
  const steps = (target, cold) => ({ runs: [{ journey: 'shared', viewport: 'desktop', steps: [
    { i: 0, type: 'goto', desc: 'goto /list', requested: '/list', snapshot: snap('/list', { h1: 'Orders' }) },
    { i: 1, type: 'coldOpen', desc: 'cold open', other: true, as: 'signed-out', target, status: 200, reference: snap('/list', { h1: 'Orders' }), snapshot: cold },
  ] }] });
  assert.ok(!analyzeLog(steps('/rules', snap('/rules', { h1: 'Rules' }))).anomalies.some((x) => x.type === 'cold-open-differs'), 'different page');
  assert.ok(analyzeLog(steps('/list', snap('/list', { h1: 'Sign in' }))).anomalies.some((x) => x.type === 'cold-open-differs'), 'same page, different view');
});

test('a reference written inside brackets is found', () => {
  const dir = app({ 'components/App.tsx': Array.from({ length: 30 }, (_, i) => `// line ${i + 1}`).join('\n'), 'app/(shop)/cart/page.tsx': 'export default function Cart() {}\n' });
  const r = checkRefs('Opening adds a history entry (components/App.tsx:12, components/App.tsx:20).\nThe cart is app/(shop)/cart/page.tsx:1.\nA made-up one (components/Nope.tsx:3).', dir);
  assert.deepEqual(r.results.map((x) => x.status), ['ok', 'ok', 'ok', 'missing-file']);
});

test('the brief dates its folder by the local day, as the skill tells the agent to', () => {
  const dir = app({ 'package.json': '{"dependencies":{"next":"16.0.0"}}', 'app/page.tsx': 'export default function Home() { return <a href="/about">About</a>; }', 'app/about/page.tsx': 'export default function About() { return <h1>About</h1>; }' });
  for (const tz of ['Pacific/Kiritimati', 'Etc/GMT+12']) { // 26 hours apart, so the two local days always differ
    const r = spawnSync(process.execPath, [EA, 'brief', dir], { encoding: 'utf8', env: { ...process.env, TZ: tz } });
    const want = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    assert.match(r.stdout, new RegExp(`\\.experience-architecture/${want}/map/`), `${tz}: ${r.stdout.split('\n')[1]}`);
  }
});

// Real apps keep their addresses in one module: an object of route builders, or a list read through a function.
test('links written as routes.name() resolve to the page they build', async () => {
  const { buildModel } = await import('../../../plugin/skills/experience/scripts/lib/model.mjs');
  const dir = app({
    'package.json': '{"dependencies":{"next":"16.0.0"}}',
    'lib/routes.ts': `export const routes = {
  /** The front door. */
  home: () => "/",
  about: () => "/about",
  login: (returnTo?: string) =>
    returnTo ? \`/login?returnTo=\${encodeURIComponent(returnTo)}\` : "/login",
  team: (id: string) => \`/team/\${id}\`,
  settings: (c?: string) => settingsHref(c),
};
`,
    'app/page.tsx': `import Link from "next/link";
import { routes } from "../lib/routes";
export default function Home({ teams }) { return <main><Link href={routes.about()}>About</Link><Link href={routes.login()}>Sign in</Link>{teams.map((t) => <Link key={t.id} href={routes.team(t.id)}>{t.name}</Link>)}<Link href={routes.settings()}>Settings</Link></main>; }`,
    'app/about/page.tsx': 'export default function About() { return <h1>About</h1>; }',
    'app/login/page.tsx': 'export default function Login() { return <h1>Sign in</h1>; }',
    'app/team/[id]/page.tsx': 'export default function Team() { return <h1>Team</h1>; }',
  });
  const m = buildModel(dir);
  const reached = new Set(m.edges.filter((e) => e.status === 'ok').map((e) => e.targetRoute));
  for (const p of ['/about', '/login', '/team/:id']) assert.ok(reached.has(p), `${p} in ${[...reached]}`);
  assert.ok(m.edges.some((e) => e.status === 'dynamic' && /settings/.test(e.expr || '')), 'a builder that calls another function stays unread');
});

test('a list of places read through a function belongs to the component that renders it', async () => {
  const { buildModel } = await import('../../../plugin/skills/experience/scripts/lib/model.mjs');
  const dir = app({
    'package.json': '{"dependencies":{"next":"16.0.0"}}',
    'lib/nav.ts': `const SECTIONS = [
  { id: "settings", label: "Settings", tabs: [{ href: "/settings", label: "General" }, { href: "/settings/you", label: "You" }] },
];
export const sectionFor = (pathname: string) => SECTIONS.find((s) => s.tabs.some((t) => pathname.startsWith(t.href)));
`,
    'components/Tabs.tsx': `"use client";
import Link from "next/link";
import { sectionFor } from "../lib/nav";
export function Tabs({ pathname }) { const section = sectionFor(pathname); return <nav>{section.tabs.map((tab) => <Link key={tab.href} href={tab.href}>{tab.label}</Link>)}</nav>; }`,
    'app/layout.tsx': 'import { Tabs } from "../components/Tabs";\nexport default function Layout({ children }) { return <html><body><Tabs pathname="/" />{children}</body></html>; }',
    'app/page.tsx': 'export default function Home() { return <h1>Home</h1>; }',
    'app/settings/page.tsx': 'export default function S() { return <h1>Settings</h1>; }',
    'app/settings/you/page.tsx': 'export default function Y() { return <h1>You</h1>; }',
  });
  const m = buildModel(dir);
  const reached = new Set(m.edges.filter((e) => e.status === 'ok').map((e) => e.targetRoute));
  assert.ok(reached.has('/settings/you'), [...reached].join(' '));
});

test('a command this copy of the toolkit does not have says so, instead of printing the help as if it had run', () => {
  const r = spawnSync(process.execPath, [EA, 'nosuchcommand', '.'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /unknown command "nosuchcommand"/);
  assert.equal(r.stdout, '');
});

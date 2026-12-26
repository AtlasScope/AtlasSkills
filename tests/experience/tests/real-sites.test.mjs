// Fixes from running the toolkit on real Next.js sites: false alarms a real stack produces that the planted
// fixtures do not (no browser needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { crawlFindings, loadPlaywright, scrubbed } from '../../../plugin/skills/experience/scripts/lib/browser.mjs';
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

// ---- menus built or returned by a function, or put together from other lists ----
const MEASURE = '../../../plugin/skills/experience/scripts/lib/measure.mjs';
const MODEL = '../../../plugin/skills/experience/scripts/lib/model.mjs';
const PKG_NEXT = '{"dependencies":{"next":"16.0.0"}}';
const stub = (name) => `export default function ${name}() { return <h1>${name}</h1>; }`;
const shell = (menu) => ({
  'package.json': PKG_NEXT,
  'app/layout.tsx': 'import { Sidebar } from "../components/Sidebar";\nexport default function Layout({ children }) { return <html><body><Sidebar role="admin" />{children}</body></html>; }',
  'app/page.tsx': stub('Home'),
  ...menu,
});
const measure = async (dir) => {
  const { buildModel } = await import(MODEL);
  const { reach, reachText } = await import(MEASURE);
  const r = reach(buildModel(dir));
  return { r, text: reachText(r), depth: Object.fromEntries(r.reached.map((p) => [p.path, p.depth])) };
};

test('a menu returned by a function is read, so the pages it links to are one click away', async () => {
  const dir = app(shell({
    'lib/nav.ts': `export function buildNav(role: string): NavItem[] {
  const items = [{ href: '/reports', label: 'Reports' }];
  if (role === 'admin') items.push({ href: '/audit', label: 'Audit' });
  return items;
}
export const getBilling = (): NavItem[] => {
  return [{ href: '/billing', label: 'Billing' }];
};
export const getHelp = () => [{ href: '/help', label: 'Help' }];
`,
    'components/Sidebar.tsx': `import Link from "next/link";
import { buildNav, getBilling, getHelp } from "../lib/nav";
export function Sidebar({ role }) {
  const a = buildNav(role); const b = getBilling(); const c = getHelp();
  return <nav>{[...a, ...b, ...c].map((i) => <Link key={i.href} href={i.href}>{i.label}</Link>)}</nav>;
}`,
    'app/reports/page.tsx': stub('Reports'), 'app/audit/page.tsx': stub('Audit'), 'app/billing/page.tsx': stub('Billing'), 'app/help/page.tsx': stub('Help'),
  }));
  const { depth, r } = await measure(dir);
  assert.deepEqual(depth, { '/': 0, '/reports': 1, '/audit': 1, '/billing': 1, '/help': 1 });
  assert.deepEqual(r.unreachable, []);
});

test('a menu put together from other lists, in one file or several, is read', async () => {
  const dir = app(shell({
    'lib/base.ts': `export const base = [{ href: '/reports', label: 'Reports' }];
export const admin = [{ href: '/audit', label: 'Audit' }];
export const everyone = [...base, ...admin];
export const joined = base.concat(admin);
`,
    'lib/more.ts': `import { everyone } from "./base";
import { getHelp } from "./help";
export const everything = [...everyone, ...getHelp(), { href: '/billing', label: 'Billing' }];
`,
    'lib/help.ts': `export function getHelp() { return [{ href: '/help', label: 'Help' }]; }`,
    'components/Sidebar.tsx': `import Link from "next/link";
import { everything } from "../lib/more";
export function Sidebar() { return <nav>{everything.map((i) => <Link key={i.href} href={i.href}>{i.label}</Link>)}</nav>; }`,
    'app/reports/page.tsx': stub('Reports'), 'app/audit/page.tsx': stub('Audit'), 'app/billing/page.tsx': stub('Billing'), 'app/help/page.tsx': stub('Help'),
  }));
  const { depth } = await measure(dir);
  assert.deepEqual(depth, { '/': 0, '/reports': 1, '/audit': 1, '/billing': 1, '/help': 1 });
  // a list joined with concat is read the same way
  const dir2 = app(shell({
    'lib/base.ts': `const a = [{ href: '/reports', label: 'Reports' }];
const b = [{ href: '/audit', label: 'Audit' }];
export const joined = a.concat(b);`,
    'components/Sidebar.tsx': `import Link from "next/link";
import { joined } from "../lib/base";
export function Sidebar() { return <nav>{joined.map((i) => <Link key={i.href} href={i.href}>{i.label}</Link>)}</nav>; }`,
    'app/reports/page.tsx': stub('Reports'), 'app/audit/page.tsx': stub('Audit'),
  }));
  assert.deepEqual((await measure(dir2)).depth, { '/': 0, '/reports': 1, '/audit': 1 });
});

test('a menu the scan cannot fully read says so, on the page that shows it', async () => {
  const dir = app(shell({
    'lib/nav.ts': `export function buildNav(extra: NavItem[]) {
  return [{ href: '/reports', label: 'Reports' }, ...extra, ...fetchItems()];
}
export const fromData = (rows) => rows.map((r) => ({ href: r.path, label: r.name }));
`,
    'components/Sidebar.tsx': `import Link from "next/link";
import { buildNav, fromData } from "../lib/nav";
export function Sidebar({ rows }) {
  const items = [...buildNav([]), ...fromData(rows)];
  return <nav>{items.map((i) => <Link key={i.href} href={i.href}>{i.label}</Link>)}</nav>;
}`,
    'app/reports/page.tsx': stub('Reports'),
  }));
  const { buildModel } = await import(MODEL);
  const m = buildModel(dir);
  const unread = m.edges.filter((e) => e.status === 'dynamic').map((e) => e.expr);
  assert.ok(unread.some((x) => /buildNav: \.\.\.extra/.test(x)), unread.join(' | '));
  assert.ok(unread.some((x) => /fromData: href: r\.path/.test(x)), unread.join(' | '));
  const { r, text } = await measure(dir);
  assert.equal(r.reached.find((p) => p.path === '/reports').depth, 1);
  assert.ok(r.couldNotSee.unreadLinks.length >= 2);
  assert.match(text, /at most 1 {2}\/reports/);
});

test('a menu list used without a link written from it is recorded as unread, not dropped', async () => {
  const dir = app(shell({
    'lib/nav.ts': `export const fromData = (rows) => rows.map((r) => ({ href: r.path, label: r.name }));`,
    'components/Sidebar.tsx': `import { fromData } from "../lib/nav";
import { NavList } from "./NavList";
export function Sidebar({ rows }) { return <nav><NavList items={fromData(rows)} /></nav>; }`,
    'components/NavList.tsx': 'export function NavList({ items }) { return <ul>{items.length}</ul>; }',
  }));
  const { buildModel } = await import(MODEL);
  assert.ok(buildModel(dir).edges.some((e) => e.status === 'dynamic' && /fromData/.test(e.expr || '')));
});

test('reach prints "at most N" when a page on the way has unread links, and only then', async () => {
  const { buildModel } = await import(MODEL);
  const { reach, reachText } = await import(MEASURE);
  const files = (home) => ({
    'package.json': PKG_NEXT,
    'app/page.tsx': `import Link from "next/link";\nexport default function Home({ slug }) { return <main>${home}<Link href="/a">A</Link></main>; }`,
    'app/a/page.tsx': 'import Link from "next/link";\nexport default function A() { return <Link href="/a/b">B</Link>; }',
    'app/a/b/page.tsx': stub('B'),
  });
  const clean = reachText(reach(buildModel(app(files(''))))); // nothing unread anywhere
  assert.doesNotMatch(clean, /at most/);
  assert.match(clean, /\n {2} 2 {2}\/a\/b/);
  const blind = reach(buildModel(app(files('<Link href={`/${slug}`}>Pick</Link>'))));
  const text = reachText(blind);
  assert.match(text, /at most 1 {2}\/a /);
  assert.match(text, /at most 2 {2}\/a\/b/);
  assert.match(text, /deepest at most 2/);
  assert.equal(blind.reached.find((p) => p.path === '/').atMost, undefined, 'the entry point is not a ceiling');
  // unread links on a page that is not on the way there do not turn its depth into a ceiling
  const off = reach(buildModel(app({
    ...files(''),
    'app/a/b/page.tsx': 'import Link from "next/link";\nexport default function B({ slug }) { return <Link href={`/${slug}`}>x</Link>; }',
  })));
  assert.equal(off.reached.find((p) => p.path === '/a/b').atMost, undefined);
});

test('an app that builds most of its links in code reports every depth as a ceiling', async () => {
  const { buildModel } = await import(MODEL);
  const { reach, reachText } = await import(MEASURE);
  const dir = app({
    'package.json': PKG_NEXT,
    'app/page.tsx': 'import Link from "next/link";\nexport default function Home() { return <Link href="/a">A</Link>; }',
    'app/a/page.tsx': 'import Link from "next/link";\nexport default function A({ xs }) { return <div>{xs.map((x) => <Link key={x.id} href={x.url}>{x.id}</Link>)}<Link href="/b">b</Link>{xs.map((x) => <Link key={x.id} href={x.next}>{x.id}</Link>)}</div>; }',
    'app/b/page.tsx': stub('B'), 'app/e/page.tsx': stub('E'), 'app/f/page.tsx': stub('F'), 'app/g/page.tsx': stub('G'),
  });
  const r = reach(buildModel(dir));
  assert.ok(r.counts.unreachable >= 3);
  assert.ok(r.reached.filter((p) => p.depth).every((p) => p.atMost));
  assert.match(reachText(r), /at most 1 {2}\/a /);
});

// ---- ea sitemap --out ----
test('ea sitemap writes where --out says, like the other commands', () => {
  const dir = app({ 'package.json': PKG_NEXT, 'app/page.tsx': stub('Home'), 'app/about/page.tsx': stub('About') });
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ea-sitemap-'));
  const run = (...a) => spawnSync(process.execPath, [EA, ...a], { encoding: 'utf8' });
  assert.equal(run('map', dir, '--out', path.join(out, 'map')).status, 0);
  const model = path.join(out, 'map', 'model.json');
  const plain = run('sitemap', model);
  assert.match(plain.stdout, /flowchart|graph/, 'without --out it still prints');
  const folder = run('sitemap', model, '--out', path.join(out, 'maps', 'new'));
  assert.equal(folder.status, 0, folder.stderr);
  assert.equal(folder.stdout.includes('/about'), false, 'nothing is printed when it is written');
  assert.equal(fs.readFileSync(path.join(out, 'maps', 'new', 'sitemap.mmd'), 'utf8').trim(), plain.stdout.trim());
  const file = path.join(out, 'one.mmd');
  assert.equal(run('sitemap', model, '--out', file).status, 0);
  assert.equal(fs.readFileSync(file, 'utf8').trim(), plain.stdout.trim());
  assert.notEqual(run('sitemap', model, '--out').status, 0, '--out with no value is an error');
});

// ---- route handlers under an examples folder ----
test('a route handler in a folder called examples is mapped when it is inside the route tree, and one outside it is not', async () => {
  const { buildModel } = await import(MODEL);
  const dir = app({
    'package.json': PKG_NEXT,
    'app/page.tsx': stub('Home'),
    'app/examples/page.tsx': stub('Examples'),
    'app/examples/hello/route.ts': 'export function GET() { return new Response("hi"); }',
    'app/api/examples/[id]/route.ts': 'export function GET() { return new Response("hi"); }',
    'pages/api/examples/list.js': 'export default function handler() {}',
    'examples/starter/app/page.tsx': stub('Starter'),
    'examples/starter/app/demo/route.ts': 'export function GET() { return new Response("hi"); }',
  });
  const m = buildModel(dir);
  const seen = m.routes.map((r) => `${r.kind} ${r.path}`);
  for (const want of ['api /examples/hello', 'api /api/examples/:id', 'api /api/examples/list', 'page /examples']) assert.ok(seen.includes(want), `${want} in ${seen}`);
  assert.ok(!m.routes.some((r) => r.file.startsWith('examples/')), 'a sample app beside the real one is not part of it');
});

// ---- React Router 7 and Remix routes ----
const PKG_RR7 = JSON.stringify({ dependencies: { 'react-router': '^7.9.0', '@react-router/dev': '^7.9.0' } });
const link = (name, ...to) => `import { Link } from "react-router";\nexport default function ${name}() { return <nav>${to.map((t) => `<Link to="${t}">${t}</Link>`).join('')}</nav>; }`;

test('a React Router 7 route config is read: index, layout, prefix and nested routes', async () => {
  const { buildModel } = await import(MODEL);
  const dir = app({
    'package.json': PKG_RR7,
    'app/routes.ts': `import { type RouteConfig, index, layout, prefix, route } from "@react-router/dev/routes";
// route("old", "./old.tsx") is gone
export default [
  index("./home.tsx"),
  layout("./shell.tsx", [route("settings", "./settings.tsx", { id: "prefs" })]),
  ...prefix("concerts", [index("./concerts/list.tsx"), route(":city", "./concerts/city.tsx")]),
  route("team", "./team.tsx", [index("./team-home.tsx"), route("people", "./people.tsx")]),
  route("feed.xml", "./feed.ts"),
] satisfies RouteConfig;`,
    'app/root.tsx': link('Root', '/', '/concerts'),
    'app/home.tsx': link('Home', '/settings', '/feed.xml'),
    'app/shell.tsx': link('Shell', '/team'),
    'app/feed.ts': 'export function loader() { return new Response("<rss/>"); }',
    ...Object.fromEntries(['settings', 'concerts/list', 'concerts/city', 'team', 'team-home', 'people'].map((f) => [`app/${f}.tsx`, link('Page', '/')])),
    'app/routes/leftover.tsx': link('Leftover', '/'),
  });
  const m = buildModel(dir);
  const pages = Object.fromEntries(m.routes.filter((r) => r.kind === 'page').map((r) => [r.path, r]));
  assert.deepEqual(Object.keys(pages).sort(), ['/', '/concerts', '/concerts/:city', '/settings', '/team', '/team/people']);
  assert.equal(pages['/concerts/:city'].file, 'app/concerts/city.tsx');
  assert.deepEqual(pages['/settings'].layouts, ['app/root.tsx', 'app/shell.tsx']);
  assert.deepEqual(m.edges.filter((e) => e.status === 'dead'), []);
  assert.equal(m.edges.find((e) => e.target === '/team').targetRoute, '/team');
  assert.equal(m.edges.find((e) => e.target === '/feed.xml').status, 'served');
});

test('a React Router 7 config that asks for the files in app/routes gets both', async () => {
  const { buildModel } = await import(MODEL);
  const dir = app({
    'package.json': PKG_RR7,
    'app/routes.ts': 'import { route } from "@react-router/dev/routes";\nimport { flatRoutes } from "@react-router/fs-routes";\nexport default [route("extra", "./extra.tsx"), ...(await flatRoutes())];',
    'app/extra.tsx': stub('Extra'),
    'app/routes/about.tsx': stub('About'),
  });
  assert.deepEqual(buildModel(dir).routes.map((r) => r.path), ['/about', '/extra']);
});

test('a Remix layout with no address is not listed as a page and does not hide the index', async () => {
  const { buildModel } = await import(MODEL);
  const dir = app({
    'package.json': JSON.stringify({ dependencies: { '@remix-run/react': '^2.0.0' } }),
    'app/routes/_app.tsx': stub('App'),
    'app/routes/_index.tsx': stub('Home'),
    'app/routes/_app.orders.tsx': stub('Orders'),
  });
  assert.deepEqual(buildModel(dir).routes.map((r) => `${r.path} ${r.file}`), ['/ app/routes/_index.tsx', '/orders app/routes/_app.orders.tsx']);
});

test('a link to a route handler or a file in public/ is not a dead link', async () => {
  const { buildModel } = await import(MODEL);
  const dir = app({
    'package.json': PKG_NEXT,
    'app/page.tsx': 'export default function Home() { return <p><a href="/api/export">Export</a><a href="/files/price%20list.pdf">Prices</a><a href="/files">Files</a><a href="/gone.pdf">Gone</a></p>; }',
    'app/api/export/route.ts': 'export function GET() { return new Response("a,b"); }',
    'public/files/price list.pdf': '%PDF',
  });
  const m = buildModel(dir);
  assert.deepEqual(m.edges.map((e) => [e.target, e.status]), [['/api/export', 'served'], ['/files/price%20list.pdf', 'served'], ['/files', 'dead'], ['/gone.pdf', 'dead']]);
});

// ---- what a journey and a crawl write ----
test('historyDelta counts the entries the step before it added', () => {
  const run = (expect) => analyzeLog({ runs: [{ journey: 'j', viewport: 'desktop', steps: [
    { i: 0, type: 'goto', desc: 'goto /a', snapshot: snap('/a') },
    { i: 1, type: 'click', desc: 'click Filter', snapshot: snap('/a?f=1', { historyLength: 3, history: { push: 1, replace: 0, pop: 0 } }) },
    { i: 2, type: 'expect', desc: 'expect', expect, snapshot: snap('/a?f=1', { historyLength: 3, history: { push: 1, replace: 0, pop: 0 } }) },
  ] }] }).expectations.map((e) => [e.observed, e.pass]);
  assert.deepEqual(run({ historyDelta: 1 }), [[1, true]]);
  assert.deepEqual(run({ historyDelta: 0 }), [[1, false]]);
  const first = analyzeLog({ runs: [{ journey: 'j', viewport: 'desktop', steps: [{ i: 0, type: 'goto', desc: 'goto /a', snapshot: snap('/a') }, { i: 1, type: 'expect', desc: 'expect', expect: { historyDelta: 0 }, snapshot: snap('/a') }] }] });
  assert.equal(first.expectations[0].pass, null);
  // after "continue": true the journey is in the new tab, whose history starts at one entry
  const at = (path, historyLength, push = 0) => snap(path, { historyLength, history: { push, replace: 0, pop: 0 } });
  const tab = analyzeLog({ runs: [{ journey: 'j', viewport: 'desktop', steps: [
    { i: 0, type: 'goto', desc: 'goto /a', snapshot: at('/a', 2) },
    { i: 1, type: 'click', desc: 'click', snapshot: at('/a?f=1', 3, 1) },
    { i: 2, type: 'openInNewTab', desc: 'open', other: true, continued: true, snapshot: at('/b', 1) },
    { i: 3, type: 'click', desc: 'click', snapshot: at('/b?f=1', 2, 1) },
    { i: 4, type: 'expect', desc: 'expect', expect: { historyDelta: 1 }, snapshot: at('/b?f=1', 2, 1) },
  ] }] });
  assert.deepEqual(tab.expectations.map((e) => [e.observed, e.pass]), [[1, true]]);
});

const playwright = await loadPlaywright().catch(() => null);
test('a crawl masks secret URL parameters and cookie values in the files it writes', { skip: playwright ? false : 'Playwright is not installed' }, async () => {
  const server = http.createServer((req, res) => {
    res.setHeader('content-type', 'text/html');
    res.end(`<title>Home</title><h1>Home</h1><p>Hello ${/who=([^;]*)/.exec(req.headers.cookie || '')?.[1]}</p><nav><a href="/invite?token=fake-invite-value&amp;tab=1">Invite</a><a href="/plain?%zz=1">Odd</a><a href="/who/fake-cookie-value">Me</a></nav>`);
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ea-crawl-'));
  try {
    const child = spawn(process.execPath, [EA, 'crawl', `http://127.0.0.1:${server.address().port}/?api_key=fake-key-value`, '--cookie', 'who=fake-cookie-value', '--max', '4', '--out', out]);
    const code = await new Promise((done) => child.on('close', done));
    assert.equal(code, 0);
  } finally { server.close(); }
  for (const f of ['crawl.json', 'crawl.md']) {
    const text = fs.readFileSync(path.join(out, f), 'utf8');
    for (const secret of ['fake-invite-value', 'fake-key-value', 'fake-cookie-value']) assert.ok(!text.includes(secret), `${secret} in ${f}`);
    assert.match(text, /token=REDACTED&tab=1/);
  }
});

test('masking a saved file never breaks its JSON', () => {
  const data = { isBody: true, status: 200, total: 123456, error: 'navigating to "http://x.test/bad?token=abc", waiting', note: 'consent is true', '/a?token=abc': 1 };
  const back = JSON.parse(scrubbed(data, ['true', '123456']));
  assert.equal(back.isBody, true);
  assert.equal(back.status, 200);
  assert.match(back.error, /token=REDACTED", waiting$/);
  assert.ok(!/true|123456|abc/.test(JSON.stringify({ ...back, isBody: null })));
});

test('React Router 7: a parent with no index child, a re-exported page, and routes from another folder reader', async () => {
  const { buildModel } = await import(MODEL);
  const own = buildModel(app({
    'package.json': PKG_RR7,
    'app/routes.ts': 'import { index, route } from "@react-router/dev/routes";\nexport default [index("./home.tsx"), route("team", "./team.tsx", [route("people", "./people.tsx")]), route("re", "./re.tsx")];',
    'app/home.tsx': link('Home', '/team', '/re', '/team/people'), 'app/team.tsx': link('Team', '/'), 'app/people.tsx': link('People', '/'), 'app/re.tsx': 'export { default } from "./team";',
  }));
  assert.deepEqual(own.routes.map((r) => `${r.kind} ${r.path}`).sort(), ['page /', 'page /re', 'page /team', 'page /team/people']);
  assert.ok(own.edges.every((e) => e.status === 'ok'));
  const adapted = buildModel(app({
    'package.json': PKG_RR7,
    'app/routes.ts': 'import type { RouteConfig } from "@react-router/dev/routes";\nimport { remixRoutesOptionAdapter } from "@react-router/remix-routes-option-adapter";\nimport { flatRoutes } from "remix-flat-routes";\nexport default remixRoutesOptionAdapter((d) => flatRoutes("routes", d)) satisfies RouteConfig;',
    'app/routes/_index.tsx': stub('Home'), 'app/routes/about.tsx': stub('About'),
  }));
  assert.deepEqual(adapted.routes.map((r) => r.path), ['/', '/about']);
});

test('a catch-all that only answers "not found" does not make a broken link work', async () => {
  const { buildModel } = await import(MODEL);
  const m = buildModel(app({
    'package.json': JSON.stringify({ dependencies: { '@remix-run/react': '^2.0.0' } }),
    'app/routes/_index.tsx': link('Home', '/nope'),
    'app/routes/$.tsx': 'export const loader = () => { throw new Response("Not found", { status: 404 }); };',
  }));
  assert.equal(m.edges.find((e) => e.target === '/nope').status, 'dead');
});

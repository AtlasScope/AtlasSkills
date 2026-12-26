#!/usr/bin/env node
// experience-architecture toolkit CLI. Zero dependencies; Playwright is optional (browser commands).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [cmd, ...rest] = process.argv.slice(2);

function parse(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      if (v !== undefined) o[k] = v;
      else if (args[i + 1] && !args[i + 1].startsWith('--')) o[k] = args[++i];
      else o[k] = true;
    } else o._.push(a);
  }
  return o;
}
const opts = parse(rest);
const outDir = (def) => { const d = path.resolve(opts.out || def); fs.mkdirSync(d, { recursive: true }); return d; };
const write = (dir, name, data) => { const f = path.join(dir, name); fs.writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data, null, 2)); return f; };
// --ci exit codes: 0 verified pass, 1 failure, 2 nothing was verified (no stated check was evaluated).
const CI_EXIT = { pass: 0, fail: 1, exploratory: 2 };
// Cookie values that must not reach a file. Three characters or fewer would erase unrelated text.
const secretCookies = (cookies) => cookies.map((c) => c.value).filter((v) => v && v.length >= 4);
const readJson = (f) => JSON.parse(fs.readFileSync(path.resolve(f), 'utf8'));

const HELP = `ea <command> [options]

Static analysis (no browser needed)
  map [root] [--out dir]                 Route inventory, chrome, nav graph, signals -> model.json, summary.md, *.mmd
  routes [root]                          Print the route table only
  brief [root] [--area a,b] [--out dir]  Map, save artifacts, print a compact digest (used by the skills at load time)
  sitemap <model.json|proposal.json> [--out dir|file.mmd]
                                         Mermaid site map (current model or a proposal); with --out, written as sitemap.mmd
                                         in that folder (or to that .mmd file) instead of printed

Measure (static, read-only, prints to the terminal; add --json for data; exit 2 on bad input)
  reach [root|model.json] [--entry /path] [--crawl crawl.json]
                                         Clicks from the entry point to every page, pages no link reaches, dead ends,
                                         pages with a single way in, and what the scan could not read
  task [root|model.json] --path /a,/b,/c | --to /c [--from /a] [--before root|model.json [--before-path ...]]
                                         Steps, choices and form fields along a task path; with --before, the change
  names [root|model.json]                Pages called different things, and names used for more than one page
  diff <before> <after> [--mapping mapping.json] [--entry /path] [--ci]
                                         What a restructure changed between two maps. --ci exits 1 on a regression

Browser (needs Playwright; otherwise use 'probe' with your browser tools)
  crawl <url> [--max 60] [--viewport desktop|mobile|WxH] [--cookie name=value] [--storage-state f] [--out dir]
                                         Runtime link graph by page region, 404s, redirects, near-duplicate pages
  journey <spec.json> [--base url] [--viewport v] [--out dir] [--ci] [--screenshots] [--keep-text] [--reveal]
                                         Run journeys step by step, snapshot state after every step, check invariants.
                                         Verdict: PASS (stated checks met, no open defects), FAIL (a check failed, a
                                         journey stopped, or a defect not listed under "accept"), or EXPLORATORY (no
                                         stated check; nothing verified). --ci exits 0 / 1 / 2 for these.
  shakedown <url> [--max 25] [--controls 20] [--forms 5] [--max-actions 300] [--minutes 15] [--viewport v]
            [--cookie name=value] [--storage-state f] [--writes none|safe --confirm-host <host>] [--screenshots]
            [--out dir] [--ci]
                                         Use the app like a first-time user: open pages, press every safe control,
                                         fill and submit forms with test values, and rank what broke (errors,
                                         failed requests, dead pages, controls that do nothing). Writes are blocked
                                         unless --writes safe, which still blocks delete, pay and send. --ci exits 1
                                         when something is broken
  probe                                  Print the state-snapshot script to run in any browser tool
  transitions <log.json> [--out dir] [--ci]  Analyze a journey log (from 'journey' or hand-collected probe snapshots)

Reports
  refs <report.md> [--root app] [--ci]   Check every file:line reference in a report against the source: the file
                                         exists, the line exists, quoted identifiers are near it. --ci exits 1 on
                                         any wrong reference

Design and migration
  prototype <proposal.json...> [--out file.html]   Clickable navigation prototype of one or more proposals
  migrate <model.json> <mapping.json> [--out dir]  URL migration coverage, redirect config, regression journeys
`;

async function main() {
  switch (cmd) {
    case 'map': {
      const { buildModel } = await import('./lib/model.mjs');
      const { summaryMarkdown, navGraphMermaid, navGraphDot, sitemapMermaid } = await import('./lib/render.mjs');
      const root = path.resolve(opts._[0] || '.');
      const model = buildModel(root);
      const dir = outDir(path.join(root, '.experience-architecture', 'map'));
      write(dir, 'model.json', model);
      write(dir, 'summary.md', summaryMarkdown(model));
      write(dir, 'nav-graph.mmd', navGraphMermaid(model));
      write(dir, 'nav-graph.dot', navGraphDot(model));
      const status = (r) => (r.inbound?.length === 0 && r.path !== '/' ? 'orphan' : undefined);
      write(dir, 'sitemap-current.mmd', sitemapMermaid(model.routes.filter((r) => r.kind === 'page').map((r) => ({ path: r.path, status: status(r) })), { title: 'current' }));
      const by = (a) => model.signals.filter((s) => s.area === a).length;
      console.log(`${model.project.name}: ${model.counts.pages} pages, ${model.chrome.length} chrome components, ${model.counts.edges} nav refs, ${model.counts.signals} signals (ia ${by('ia')}, routing ${by('routing')}, chrome ${by('chrome')}, continuity ${by('continuity')})`);
      console.log(`Wrote ${dir}/{model.json,summary.md,nav-graph.mmd,nav-graph.dot,sitemap-current.mmd}`);
      break;
    }
    case 'brief': {
      // Compact digest for injection into a skill at load time. Never fails the caller.
      try {
        const { buildModel } = await import('./lib/model.mjs');
        const { summaryMarkdown, navGraphMermaid, navGraphDot, sitemapMermaid } = await import('./lib/render.mjs');
        const root = path.resolve(opts._[0] || '.');
        const model = buildModel(root);
        const pages = model.routes.filter((r) => r.kind === 'page');
        if (!pages.length) { console.log(`ea brief: no routes found under ${root}. If the app lives elsewhere (monorepo package, other folder), run: ea map <app-root> --out <dir>`); break; }
        const now = new Date(); // the local day, the one `date +%F` gives, so the map lands beside the rest of the day's output
        const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const base = opts.out ? path.resolve(opts.out) : fs.existsSync(path.join(root, '.artifacts')) ? path.join(root, '.artifacts', 'experience-architecture', day) : path.join(root, '.experience-architecture', day);
        let dir = path.join(base, 'map');
        try { fs.mkdirSync(dir, { recursive: true }); } catch { dir = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'ea-map-')); }
        write(dir, 'model.json', model); write(dir, 'summary.md', summaryMarkdown(model)); write(dir, 'nav-graph.mmd', navGraphMermaid(model)); write(dir, 'nav-graph.dot', navGraphDot(model));
        write(dir, 'sitemap-current.mmd', sitemapMermaid(pages.map((r) => ({ path: r.path, status: r.inbound?.length === 0 && r.path !== '/' ? 'orphan' : undefined }))));
        const areas = opts.area ? String(opts.area).split(',') : ['ia', 'routing', 'chrome', 'continuity'];
        const sigs = model.signals.filter((x) => areas.includes(x.area));
        const L = [];
        L.push(`Static map of ${model.project.name} (${model.project.frameworks.join(', ') || 'framework unknown'}): ${pages.length} pages, ${model.chrome.length} persistent nav components, ${model.counts.edges} navigation references, ${model.redirects.length} redirects, ${model.guards.length} auth guards.`);
        L.push(`Artifacts: ${dir}/ (model.json, summary.md with the full route table, nav-graph.mmd, sitemap-current.mmd). Write the rest of this review's output beside that folder: ${path.dirname(dir)}/`);
        L.push(`Pages: ${pages.map((r) => r.path).join('  ')}`);
        if (model.chrome.length) L.push(`Chrome: ${model.chrome.map((c) => `${c.file} [${c.targets.length} destinations, active=${c.activeStrategy || 'none'}]`).join('; ')}`);
        L.push('', `Signals${opts.area ? ' (' + areas.join(', ') + ')' : ''}: candidates to confirm in code or the browser, not findings yet.`);
        for (const x of sigs) L.push(`- ${x.id} ${x.title}. ${(x.evidence || []).slice(0, 3).map((e) => e.file + (e.line ? ':' + e.line : '')).join(', ')}`);
        if (!sigs.length) L.push('- none in these areas');
        const dyn = model.edges.filter((e) => e.status === 'dynamic').length;
        if (dyn) L.push('', `${dyn} navigation target(s) are computed at runtime and unresolved; see the end of summary.md.`);
        console.log(L.join('\n'));
      } catch (e) { console.log(`ea brief could not map this folder (${e.message}). Run ea map <app-root> manually.`); }
      break;
    }
    case 'routes': {
      const { buildModel } = await import('./lib/model.mjs');
      const m = buildModel(path.resolve(opts._[0] || '.'));
      for (const r of m.routes) console.log(`${r.kind.padEnd(12)} ${r.path.padEnd(40)} ${r.file}${r.line ? ':' + r.line : ''}${r.inbound?.length === 0 ? '  [no inbound]' : ''}`);
      break;
    }
    case 'sitemap': {
      const { sitemapMermaid } = await import('./lib/render.mjs');
      const j = readJson(opts._[0]);
      let mmd;
      if (j.routes) mmd = sitemapMermaid(j.routes.filter((r) => r.kind === 'page').map((r) => ({ path: r.path, status: r.inbound?.length === 0 && r.path !== '/' ? 'orphan' : undefined })));
      else { const { flattenProposal } = await import('./lib/prototype.mjs'); mmd = sitemapMermaid(flattenProposal(j), { title: j.name }); }
      if (opts.out === undefined) { console.log(mmd); break; }
      if (opts.out === true) throw new Error('--out needs a folder or a .mmd file name');
      // a name ending in .mmd is the file; anything else is a folder, like the other commands, and gets sitemap.mmd
      const target = /\.mmd$/i.test(opts.out) ? path.resolve(opts.out) : path.join(outDir('.'), 'sitemap.mmd');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, mmd + '\n');
      console.log(`Wrote ${target}`);
      break;
    }
    case 'probe': {
      process.stdout.write(fs.readFileSync(path.join(HERE, 'lib', 'probe.js'), 'utf8'));
      break;
    }
    case 'crawl': {
      const { crawl, crawlMarkdown, scrubText } = await import('./lib/browser.mjs');
      const dir = outDir('.experience-architecture/crawl');
      const cookies = [].concat(opts.cookie || []).filter((c) => typeof c === 'string').map((c) => { const [name, ...v] = c.split('='); return { name, value: v.join('=') }; });
      const res = await crawl(opts._[0], { max: Number(opts.max || 60), viewport: opts.viewport, storageState: opts['storage-state'], cookies, include: opts.include, exclude: opts.exclude });
      const save = (name, data) => write(dir, name, scrubText(typeof data === 'string' ? data : JSON.stringify(data, null, 2), secretCookies(cookies)));
      save('crawl.json', res); save('crawl.md', crawlMarkdown(res));
      console.log(`Crawled ${res.pages.length} pages; ${res.findings.length} findings. Wrote ${dir}/crawl.{json,md}`);
      break;
    }
    case 'shakedown': {
      const { shakedown, shakedownMarkdown, shakedownIssues } = await import('./lib/shakedown.mjs');
      if (!opts._[0]) throw new Error('usage: ea shakedown <url> [--writes none|safe --confirm-host <host>]');
      const dir = outDir('.experience-architecture/shakedown');
      const cookies = [].concat(opts.cookie || []).filter((c) => typeof c === 'string').map((c) => { const [name, ...v] = c.split('='); return { name, value: v.join('=') }; });
      const num = (k, d) => {
        if (opts[k] === undefined) return d;
        const v = Number(opts[k]);
        if (opts[k] === true || !Number.isFinite(v) || v <= 0) throw new Error(`--${k} needs a positive number (got ${opts[k] === true ? 'nothing' : opts[k]})`);
        return v;
      };
      const res = await shakedown(opts._[0], { max: num('max', 25), controlsPerPage: num('controls', 20), formsPerPage: num('forms', 5), maxActions: num('max-actions', 300), minutes: num('minutes', 15), viewport: opts.viewport, storageState: opts['storage-state'], cookies, writes: opts.writes || 'none', confirmHost: opts['confirm-host'], screenshots: opts.screenshots ? path.join(dir, 'shots') : null });
      const { scrubText } = await import('./lib/browser.mjs');
      const save = (name, data) => write(dir, name, scrubText(typeof data === 'string' ? data : JSON.stringify(data, null, 2), secretCookies(cookies)));
      save('shakedown.json', res); save('shakedown.md', shakedownMarkdown(res)); save('issues.json', shakedownIssues(res));
      const broken = res.findings.filter((f) => f.level === 'broken').length;
      console.log(`${res.pages.length} page(s), ${res.actions} action(s): ${res.findings.length} problem(s), ${broken} broken.${res.stoppedFor ? ` Stopped at ${res.stoppedFor}.` : ''}\nWrote ${dir}/{shakedown.md,shakedown.json,issues.json}`);
      if (opts.ci) process.exitCode = broken ? 1 : 0;
      break;
    }
    case 'journey': {
      const { runJourneys } = await import('./lib/browser.mjs');
      const { analyzeLog, transitionsMarkdown, transitionMermaid } = await import('./lib/transitions.mjs');
      const spec = readJson(opts._[0]);
      const dir = outDir('.experience-architecture/journeys');
      const { redactLog, sensitiveValues, scrubText } = await import('./lib/browser.mjs');
      const reveal = !!opts.reveal || !!spec.reveal;
      const log = await runJourneys(spec, { base: opts.base, viewport: opts.viewport, screenshots: opts.screenshots ? dir : null, reveal });
      const analysis = analyzeLog(log);
      // Final sweep: no typed value, cookie value or secret URL parameter from this run reaches disk.
      const secrets = reveal ? [] : sensitiveValues(spec);
      const save = (name, data) => write(dir, name, reveal ? data : scrubText(typeof data === 'string' ? data : JSON.stringify(data, null, 2), secrets));
      save('journey-log.json', opts['keep-text'] ? log : redactLog(log));
      save('transitions.json', analysis);
      save('transitions.md', transitionsMarkdown(analysis));
      save('transitions.mmd', transitionMermaid(analysis));
      console.log(`${log.runs.length} journey run(s). ${analysis.verdict.summary}\nWrote ${dir}/{journey-log.json,transitions.*}`);
      if (analysis.verdict.result !== 'pass') console.log('Read transitions.md before reporting anything as working.');
      if (opts.ci) process.exitCode = CI_EXIT[analysis.verdict.result];
      break;
    }
    case 'transitions': {
      const { analyzeLog, transitionsMarkdown, transitionMermaid } = await import('./lib/transitions.mjs');
      const analysis = analyzeLog(readJson(opts._[0]));
      const dir = outDir(path.dirname(path.resolve(opts._[0])));
      write(dir, 'transitions.json', analysis); write(dir, 'transitions.md', transitionsMarkdown(analysis)); write(dir, 'transitions.mmd', transitionMermaid(analysis));
      console.log(`${analysis.verdict.summary}\nWrote ${dir}/transitions.*`);
      if (opts.ci) process.exitCode = CI_EXIT[analysis.verdict.result];
      break;
    }
    case 'refs': {
      const { checkRefs, refsMarkdown } = await import('./lib/refs.mjs');
      const file = opts._[0];
      if (!file) throw new Error('usage: ea refs <report.md> [--root app]');
      const r = checkRefs(fs.readFileSync(path.resolve(file), 'utf8'), path.resolve(opts.root || '.'));
      console.log(refsMarkdown(r, path.basename(file)));
      if (opts.ci && r.bad) process.exitCode = 1;
      break;
    }
    case 'prototype': {
      const { prototypeHtml } = await import('./lib/prototype.mjs');
      const proposals = opts._.map(readJson);
      const file = path.resolve(opts.out || '.experience-architecture/prototype.html');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, prototypeHtml(proposals));
      console.log(`Wrote ${file} (${proposals.length} proposal(s))`);
      break;
    }
    case 'migrate': {
      const { planMigration, migrationMarkdown } = await import('./lib/migrate.mjs');
      const plan = planMigration(readJson(opts._[0]), readJson(opts._[1]));
      const dir = outDir('.experience-architecture/migration');
      write(dir, 'migration.json', plan); write(dir, 'migration.md', migrationMarkdown(plan));
      write(dir, 'regression-journeys.json', plan.regressionSpec);
      if (plan.nextRedirects) write(dir, 'next-redirects.js', plan.nextRedirects);
      console.log(`${plan.coverage.mapped}/${plan.coverage.total} current pages accounted for, ${plan.problems.length} problem(s), ${plan.codeUpdates.length} code reference(s) to update. Wrote ${dir}/`);
      if (plan.problems.length && opts.ci) process.exitCode = 1;
      break;
    }
    case 'reach': case 'task': case 'names': case 'diff': {
      const M = await import('./lib/measure.mjs');
      const FLAGS = { reach: ['entry', 'crawl', 'json'], task: ['path', 'to', 'from', 'before', 'before-path', 'json'], names: ['json'], diff: ['mapping', 'entry', 'ci', 'json'] }[cmd];
      try {
        const bad = Object.keys(opts).filter((k) => k !== '_' && !FLAGS.includes(k));
        if (bad.length) throw new M.InputError(`ea ${cmd} does not take --${bad[0]}. Options: ${FLAGS.map((f) => '--' + f).join(' ')}`);
        const text = (k) => { if (opts[k] === true) throw new M.InputError(`--${k} needs a value`); return opts[k]; };
        const json = (f, what) => { try { return JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')); } catch (e) { throw new M.InputError(`Cannot read ${what} ${f}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`); } };
        // A folder is mapped in memory; a model.json from an earlier "ea map" is read as data. Neither writes anything.
        const load = async (src, what) => {
          const abs = path.resolve(src);
          let st; try { st = fs.statSync(abs); } catch { throw new M.InputError(`${what} ${src} does not exist`); }
          if (!st.isDirectory()) return M.checkModel(json(abs, what), src);
          const { buildModel } = await import('./lib/model.mjs');
          const model = buildModel(abs);
          if (!model.routes.some((r) => r.kind === 'page')) throw new M.InputError(`No pages found under ${src}. Point at the app root (the folder with the router or the HTML files)`);
          return model;
        };
        const max = cmd === 'diff' ? 2 : 1;
        if (opts._.length > max || (cmd === 'diff' && opts._.length < 2)) throw new M.InputError(cmd === 'diff' ? 'usage: ea diff <before root|model.json> <after root|model.json>' : `ea ${cmd} takes one app root or model.json`);
        const list = (v) => [].concat(v).flatMap((x) => String(x).split(',')).map((x) => x.trim()).filter(Boolean);
        const emit = (data, render) => console.log(opts.json ? JSON.stringify(data, null, 2) : render);
        const model = await load(opts._[0] || '.', cmd === 'diff' ? 'The before map' : 'The app root or map');
        if (cmd === 'reach') {
          const r = M.reach(model, { entries: opts.entry ? list(text('entry')) : ['/'], crawl: opts.crawl ? json(text('crawl'), 'the crawl file') : null });
          emit(r, M.reachText(r));
        } else if (cmd === 'task') {
          const spec = { path: opts.path ? list(text('path')) : null, from: opts.from && text('from'), to: opts.to && text('to') };
          const t = M.task(model, spec);
          if (opts['before-path'] && !opts.before) throw new M.InputError('--before-path needs --before');
          const b = opts.before ? M.task(await load(text('before'), 'The before map'), opts['before-path'] ? { path: list(text('before-path')) } : spec) : null;
          emit(b ? { before: b, after: t, change: { steps: t.totals.steps - b.totals.steps, choices: t.totals.choices - b.totals.choices, fields: t.totals.fields - b.totals.fields } } : t, M.taskText(t, b));
        } else if (cmd === 'names') {
          const n = M.names(model); emit(n, M.namesText(n));
        } else {
          const d = M.diff(model, await load(opts._[1], 'The after map'), { entries: opts.entry ? list(text('entry')) : ['/'], mapping: opts.mapping ? json(text('mapping'), 'the mapping file') : null });
          emit(d, M.diffText(d));
          if (opts.ci && d.regressions) process.exitCode = 1;
        }
      } catch (e) {
        if (!(e instanceof M.InputError)) throw e;
        console.error(`ea ${cmd}: ${e.message}`); process.exitCode = 2;
      }
      break;
    }
    default:
      // An older copy of this toolkit earlier on PATH lacks the newer commands: say which file answered.
      if (cmd && cmd !== 'help' && cmd !== '--help' && cmd !== '-h') { console.error(`ea: unknown command "${cmd}" in ${fileURLToPath(import.meta.url)}. Run "ea help" for the list; if a command the skill names is missing, an older copy of ea is being found first.`); process.exitCode = 1; }
      else process.stdout.write(HELP);
  }
}

main().catch((e) => { console.error(e.message || e); process.exitCode = 1; });

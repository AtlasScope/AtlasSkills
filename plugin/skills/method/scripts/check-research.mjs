#!/usr/bin/env node
// Checks a research ledger written in the format in references/research.md.
// Reads only. Works offline; --online asks each URL whether it still answers.
//
// Usage: node check-research.mjs <ledger.md> [--online] [--timeout <ms>] [--json]
// Exit 0: no problems (notes may remain). Exit 1: problems. Exit 2: bad usage.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TYPES = ['primary', 'secondary', 'tertiary', 'vendor', 'community'];
const CLAIM_SECTION = /\b(answer|finding|claim|result|summary|recommend|conclusion|what we know)/i;
const SOURCE_SECTION = /^sources?\b|^references?\b|^bibliography\b/i;
const MARKER = /\((inference|assumption|unverified|observed|open)\)/i;
const PLACEHOLDER_HOST = /^(example\.(com|org|net)|localhost|127\.0\.0\.1|.*\.(test|invalid|example|local))$/i;
const LOCATOR = /\b(doi:\s*10\.\d{4,}\/\S+|ISBN[:\s-]*[\dXx -]{10,})/;

export function normalizeUrl(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') && u.hostname !== 'localhost') return null;
  const params = [...u.searchParams.entries()].filter(([k]) => !/^(utm_|fbclid$|gclid$|ref$|ref_src$)/i.test(k)).sort();
  const query = params.map(([k, v]) => `${k}=${v}`).join('&');
  return `${u.hostname.toLowerCase().replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}${query ? '?' + query : ''}`;
}

export function parseLedger(text) {
  const lines = text.split(/\r?\n/);
  const header = {};
  const claims = [];
  const sources = [];
  let section = '';
  let kind = 'preamble';
  let inFence = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence || !line.trim()) return;
    const h = line.match(/^#{1,6}\s+(.*)$/);
    if (h) {
      section = h[1].trim();
      if (/^#\s/.test(line) && kind === 'preamble') return;
      kind = SOURCE_SECTION.test(section) ? 'sources' : CLAIM_SECTION.test(section) && !/^#\s/.test(line) ? 'claims' : 'other';
      return;
    }
    if (kind === 'preamble') {
      const f = line.match(/^\s*([A-Za-z][A-Za-z ]{1,20}):\s*(.+)$/);
      if (f) header[f[1].trim().toLowerCase()] = f[2].trim();
      return;
    }
    if (/^\s*(\||<!--|>)/.test(line)) return;
    const body = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim();
    if (kind === 'sources') {
      const m = body.match(/^\[(S\d+)\]\s*(.*)$/i);
      if (!m) return;
      const rest = m[2];
      const typed = rest.match(/^([a-z]+)\s*\|\s*(.*)$/i);
      const type = typed && TYPES.includes(typed[1].toLowerCase()) ? typed[1].toLowerCase() : null;
      const urls = [...rest.matchAll(/\bhttps?:\/\/[^\s)>\]]+/gi)].map((u) => u[0].replace(/[.,;]+$/, ''));
      const loose = !urls.length ? rest.match(/\b(?:www\.[^\s)]+|[a-z0-9-]+\.(?:com|org|net|gov|edu|io|dev)\/[^\s)]*)/i) : null;
      sources.push({ id: m[1].toUpperCase(), line: i + 1, type, declared: typed ? typed[1].toLowerCase() : null, urls, loose: loose ? loose[0] : null, text: rest });
    } else if (kind === 'claims') {
      if (body.split(/\s+/).length < 3) return;
      const refs = [...body.matchAll(/\[(S\d+)\]/gi)].map((r) => r[1].toUpperCase());
      claims.push({ line: i + 1, text: body, refs, marker: (body.match(MARKER) || [])[1]?.toLowerCase() || null });
    }
  });
  return { header, claims, sources };
}

export async function checkLedger(text, opts = {}) {
  const { header, claims, sources } = parseLedger(text);
  const findings = [];
  const add = (level, line, kind, message) => findings.push({ level, line, kind, message });
  const short = (s) => (s.length > 70 ? s.slice(0, 67) + '...' : s);

  if (!header.question) add('problem', 0, 'no-question', 'no "Question:" line; a reader cannot tell what was being answered');
  if (!header.date || !/\d{4}-\d{2}-\d{2}/.test(header.date)) add('note', 0, 'no-date', 'no "Date: YYYY-MM-DD" line; findings go stale and the reader needs to know when they were true');
  if (!claims.length) add('problem', 0, 'no-claims', 'no claims found under a Findings or Answer heading');
  if (!sources.length) add('problem', 0, 'no-sources', 'no sources found under a Sources heading, written as "- [S1] primary | Title. https://..."');

  const byId = new Map();
  for (const s of sources) {
    if (byId.has(s.id)) add('problem', s.line, 'duplicate-id', `${s.id} is defined twice (also line ${byId.get(s.id).line})`);
    else byId.set(s.id, s);
  }

  const used = new Set();
  for (const c of claims) {
    for (const r of c.refs) {
      used.add(r);
      if (!byId.has(r)) add('problem', c.line, 'unknown-source', `cites ${r}, which is not in Sources`);
    }
    if (!c.refs.length && !c.marker) add('problem', c.line, 'unsupported', `no source: "${short(c.text)}". Cite one or mark it (inference), (assumption), (unverified), or (observed) for something read in the project's own files`);
    if (!c.refs.length && c.marker) add('note', c.line, 'marked', `(${c.marker}) with no source: "${short(c.text)}"`);
    const known = c.refs.map((r) => byId.get(r)).filter(Boolean);
    if (known.length === 1 && known[0].type !== 'primary' && /\d/.test(c.text.replace(/\[S\d+\]/gi, ''))) {
      add('note', c.line, 'thin-number', `a figure rests on one ${known[0].type || 'untyped'} source (${known[0].id}); find where the number was first published`);
    }
  }

  const seenUrl = new Map();
  const tally = Object.fromEntries([...TYPES, 'untyped'].map((t) => [t, 0]));
  for (const s of byId.values()) {
    tally[s.type || 'untyped']++;
    if (!s.type) add('note', s.line, 'no-type', s.declared ? `${s.id} has type "${s.declared}"; use one of ${TYPES.join(', ')}` : `${s.id} has no type; start the line with one of ${TYPES.join(', ')} and a "|"`);
    if (!used.has(s.id)) add('note', s.line, 'unused-source', `${s.id} is listed but no claim cites it`);
    if (!s.urls.length) {
      if (s.loose) add('problem', s.line, 'bad-url', `${s.id}: "${s.loose}" is not a full link; write it with https://`);
      else if (!LOCATOR.test(s.text)) add('problem', s.line, 'no-locator', `${s.id} has no link, DOI or ISBN, so nobody can check it`);
    }
    for (const u of s.urls) {
      const norm = normalizeUrl(u);
      if (!norm) {
        add('problem', s.line, 'bad-url', `${s.id}: "${u}" is not a valid link`);
        continue;
      }
      const host = norm.split(/[/?]/)[0];
      if (PLACEHOLDER_HOST.test(host)) add('problem', s.line, 'dead-url', `${s.id}: ${host} is a placeholder address, not a real source`);
      if (/^http:/.test(u)) add('note', s.line, 'insecure-url', `${s.id} uses http://; check whether the https:// address works`);
      if (seenUrl.has(norm) && seenUrl.get(norm) !== s.id) add('problem', s.line, 'duplicate-url', `${s.id} is the same page as ${seenUrl.get(norm)}; one source should not count twice`);
      else seenUrl.set(norm, s.id);
    }
  }
  if (sources.length && tally.primary === 0) add('problem', 0, 'no-primary', 'no source is marked primary; the findings rest on other people\'s summaries');

  let online = null;
  if (opts.online) {
    online = { checked: 0, dead: 0, unknown: 0 };
    const fetcher = opts.fetch || globalThis.fetch;
    const timeout = opts.timeout || 8000;
    for (const s of byId.values()) {
      for (const u of s.urls) {
        if (!normalizeUrl(u)) continue;
        online.checked++;
        let status = 0;
        try {
          let res = await fetcher(u, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(timeout) });
          if (res.status >= 400) res = await fetcher(u, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(timeout) });
          status = res.status;
        } catch {
          status = 0;
        }
        if (status === 404 || status === 410) {
          online.dead++;
          add('problem', s.line, 'dead-url', `${s.id}: ${u} answered ${status} (page gone)`);
        } else if (status === 0 || status >= 400) {
          online.unknown++;
          add('note', s.line, 'unchecked-url', `${s.id}: ${u} ${status ? 'answered ' + status : 'did not answer'}; some sites refuse automated checks, so open it by hand`);
        }
      }
    }
  }

  findings.sort((x, y) => (x.level === y.level ? x.line - y.line : x.level === 'problem' ? -1 : 1));
  const supported = claims.filter((c) => c.refs.length).length;
  return { claims: claims.length, supported, marked: claims.filter((c) => !c.refs.length && c.marker).length, sources: byId.size, tally, online, findings };
}

export function formatReport(file, r) {
  const problems = r.findings.filter((f) => f.level === 'problem').length;
  const types = Object.entries(r.tally).filter(([, n]) => n).map(([t, n]) => `${n} ${t}`).join(', ') || 'none';
  const out = [
    `${file}: ${problems} problem(s), ${r.findings.length - problems} note(s)`,
    `claims: ${r.claims} (${r.supported} sourced, ${r.marked} marked, ${r.claims - r.supported - r.marked} unsupported)`,
    `sources: ${r.sources} (${types})`,
    r.online ? `links: ${r.online.checked} asked, ${r.online.dead} gone, ${r.online.unknown} could not be checked` : 'links: not checked online (pass --online to check)',
  ];
  for (const f of r.findings) {
    out.push(`${f.level === 'problem' ? 'PROBLEM' : 'note   '} ${f.line ? 'line ' + String(f.line).padEnd(4) : 'whole    '} ${f.kind}: ${f.message}`);
  }
  return out.join('\n');
}

async function main(argv) {
  const args = { files: [] };
  const usage = 'Usage: node check-research.mjs <ledger.md> [--online] [--timeout <ms>] [--json]';
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--online') args.online = true;
    else if (a === '--json') args.json = true;
    else if (a === '--timeout') args.timeout = Number(argv[++i]);
    else if (a.startsWith('--')) {
      console.error(`unknown option ${a}\n${usage}`);
      return 2;
    } else args.files.push(a);
  }
  if (args.files.length !== 1 || !fs.existsSync(args.files[0])) {
    console.error(`${args.files.length === 1 ? 'no such file: ' + args.files[0] : 'give one file'}\n${usage}`);
    return 2;
  }
  const result = await checkLedger(fs.readFileSync(args.files[0], 'utf8'), args);
  console.log(args.json ? JSON.stringify(result, null, 2) : formatReport(path.basename(args.files[0]), result));
  return result.findings.some((f) => f.level === 'problem') ? 1 : 0;
}

if (fs.existsSync(process.argv[1] ?? '') && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}

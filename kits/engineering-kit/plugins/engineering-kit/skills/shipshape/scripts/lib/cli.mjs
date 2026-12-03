// Shared command-line plumbing for the shipshape instruments: options, the report shape, and output.
// Everything printed goes through the secret redactor first.
import { redactDeep } from './secrets.mjs';

export class UsageError extends Error {}

// Flags: --name value, --name=value, bare --flag for booleans. Everything else is positional.
export function parseArgs(argv, spec) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { out._.push(arg); continue; }
    const eq = arg.indexOf('=');
    const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    if (!(name in spec)) throw new UsageError(`Unknown option --${name}.`);
    if (spec[name] === 'boolean') {
      if (eq !== -1) throw new UsageError(`Option --${name} takes no value.`);
      out[name] = true;
      continue;
    }
    const value = eq === -1 ? argv[++i] : arg.slice(eq + 1);
    if (value === undefined || (eq === -1 && value.startsWith('--'))) throw new UsageError(`Option --${name} needs a value.`);
    if (spec[name] === 'number') {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0) throw new UsageError(`Option --${name} needs a number of zero or more, got "${value}".`);
      out[name] = n;
    } else out[name] = value;
  }
  return out;
}

export const LEVELS = ['high', 'medium', 'low', 'info'];
const HEADINGS = { high: 'Needs attention', medium: 'Worth a look', low: 'Minor', info: 'For information' };
const MAX_ITEMS = 12;

// A report is { tool, target, summary: [..], findings: [{ id, level, title, detail, items }], facts, notChecked: [..] }.
export function renderText(report) {
  const out = [`${report.tool}: ${report.target}`];
  for (const line of report.summary || []) out.push(line);
  for (const level of LEVELS) {
    const group = report.findings.filter((f) => f.level === level);
    if (group.length === 0) continue;
    out.push('', `${HEADINGS[level]} (${group.length})`);
    for (const f of group) {
      out.push(`  [${f.id}] ${f.title}`);
      if (f.detail) out.push(`      ${f.detail}`);
      const items = f.items || [];
      for (const item of items.slice(0, MAX_ITEMS)) out.push(`      - ${item}`);
      if (items.length > MAX_ITEMS) out.push(`      - and ${items.length - MAX_ITEMS} more (--json lists all)`);
    }
  }
  if (!report.findings.some((f) => f.level === 'high' || f.level === 'medium')) {
    out.push('', 'Nothing found at the two higher levels. That covers only what this script checks; see below.');
  }
  if (report.notChecked && report.notChecked.length) {
    out.push('', 'Could not check');
    for (const line of report.notChecked) out.push(`  - ${line}`);
  }
  return out.join('\n');
}

export function finding(list, level, id, title, detail, items) {
  const f = { id, level, title };
  if (detail) f.detail = detail;
  if (items && items.length) f.items = items;
  list.push(f);
  return f;
}

export const plural = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : (many || `${one}s`)}`;

export function daysAgo(unixSeconds, now = Date.now()) {
  return Math.floor((now - unixSeconds * 1000) / 86400000);
}

export function age(days) {
  if (days < 1) return 'today';
  if (days < 60) return `${plural(days, 'day')} ago`;
  if (days < 730) return `${Math.round(days / 30)} months ago`;
  return `${(days / 365).toFixed(1)} years ago`;
}

export function bytes(n) {
  if (n >= 1048576) return `${(n / 1048576).toFixed(1)} MiB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KiB`;
  return `${n} bytes`;
}

// Runs main(argv) -> report. Prints text or JSON, redacted. Exit 2 on bad input, 0 when it ran.
export async function runCli(main, usage) {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) { console.log(usage); return; }
  try {
    const report = redactDeep(await main(argv));
    console.log(argv.includes('--json') ? JSON.stringify(report, null, 2) : renderText(report));
  } catch (err) {
    if (err instanceof UsageError) {
      console.error(`${redactDeep(err.message)}\n\n${usage}`);
      process.exitCode = 2;
    } else throw err;
  }
}

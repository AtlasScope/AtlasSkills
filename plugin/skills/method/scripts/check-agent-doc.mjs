#!/usr/bin/env node
// Checks a document that agents read (SKILL.md, AGENTS.md, CLAUDE.md).
// Reads only. Never looks outside --root. No network.
//
// Usage: node check-agent-doc.mjs <file.md> [--root <dir>] [--max-lines <n>] [--json]
// Exit 0: no problems (notes may remain). Exit 1: problems. Exit 2: bad usage.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VAGUE = /\b(appropriate(?:ly)?|proper(?:ly)?|as needed|as necessary|when necessary|where possible|if possible|reasonabl[ey]|robust|high[- ]quality|best practices?|careful(?:ly)?|thorough(?:ly)?|sufficient(?:ly)?|adequate(?:ly)?|user[- ]friendly|intuitive|efficient(?:ly)?|optimal|scalable|clean code|good code|and so on|etc)\b/i;
const CRITERION = /\d|`|\b(e\.g\.|i\.e\.|for example|such as|meaning|that is|because|so that|defined as|which means)\b/i;
const NEGATIVE = /\b(never|do not|don't|dont|must not|mustn't|avoid|cannot|can't|no)\b/i;
const POSITIVE = /\b(always|must|required|every time)\b/i;
const STOP = new Set('a an the to of in on at for and or but with without by from into as is are be it this that these those you your we our they them their any all each then than so if when before after not no do does don dont never always must should can cannot will only just also'.split(' '));
const SHOUT = /\b(IMPORTANT|CRITICAL|MUST|NEVER|ALWAYS|MANDATORY)\b/;
const EXAMPLE = /\b(such as|e\.g\.|for example|for instance)\b[^.]*$/i;
const GENERIC_NAMES = new Set(['AGENTS.md', 'CLAUDE.md', 'SKILL.md']);
const BARE_DOC_EXT = /\.(md|json|ya?ml|toml|sh|mjs|cjs|js|ts|py)$/i;

function findRoot(file) {
  let dir = path.dirname(file);
  for (;;) {
    if (fs.existsSync(path.join(dir, '.git'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return path.dirname(file);
    dir = up;
  }
}

function inside(root, target) {
  const rel = path.relative(root, target);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function splitFrontmatter(lines) {
  if (lines[0]?.trim() !== '---') return { fields: null, start: 0 };
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
  if (end < 0) return { fields: null, start: 0 };
  const fields = {};
  for (const l of lines.slice(1, end)) {
    const m = l.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (m) fields[m[1]] = m[2].trim();
  }
  return { fields, start: end + 1 };
}

function contentTokens(text) {
  return text
    .toLowerCase()
    .replace(/`[^`]*`/g, (m) => ' ' + m.replace(/[^a-z0-9]+/gi, '') + ' ')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/'/g, ''))
    .filter((w) => w.length > 1 && !STOP.has(w));
}

function looksLikePath(token) {
  if (!token || /\s/.test(token)) return null;
  if (/:\/\//.test(token) || /^(mailto:|#)/.test(token)) return null;
  if (/[<>*{}$|=()[\],"']/.test(token) || /^[-@]/.test(token)) return null;
  const cleaned = token.replace(/[#?].*$/, '').replace(/:\d+(-\d+)?$/, '').replace(/[.,;]+$/, '');
  if (!cleaned) return null;
  if (/^\/[^/]+$/.test(cleaned)) return null; // a slash command such as /deploy, not a path
  if (cleaned.startsWith('/') || cleaned.startsWith('~')) return { kind: 'absolute', value: cleaned };
  const hasSlash = cleaned.includes('/');
  const last = cleaned.split('/').pop();
  const hasExt = /\.[A-Za-z0-9]{1,6}$/.test(last);
  if (cleaned.startsWith('./') || cleaned.startsWith('../')) return { kind: 'path', value: cleaned };
  if (hasSlash && (hasExt || cleaned.endsWith('/'))) return { kind: 'path', value: cleaned };
  if (!hasSlash && GENERIC_NAMES.has(cleaned)) return null;
  if (!hasSlash && BARE_DOC_EXT.test(cleaned) && /^[\w.-]+$/.test(cleaned)) return { kind: 'bare', value: cleaned };
  return null;
}

function nearestPackageScripts(dir, root) {
  for (let d = dir; inside(root, d); d = path.dirname(d)) {
    const p = path.join(d, 'package.json');
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, 'utf8')).scripts || {};
      } catch {
        return {};
      }
    }
    if (d === root) break;
  }
  return null;
}

function makeTargets(dir, root) {
  for (let d = dir; inside(root, d); d = path.dirname(d)) {
    const p = path.join(d, 'Makefile');
    if (fs.existsSync(p)) {
      return new Set([...fs.readFileSync(p, 'utf8').matchAll(/^([A-Za-z0-9_.-]+)\s*:/gm)].map((m) => m[1]));
    }
    if (d === root) break;
  }
  return null;
}

export function checkAgentDoc(file, opts = {}) {
  const abs = path.resolve(file);
  const root = path.resolve(opts.root || findRoot(abs));
  const docDir = path.dirname(abs);
  const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
  const isSkill = path.basename(abs) === 'SKILL.md';
  const findings = [];
  const add = (level, line, kind, message) => findings.push({ level, line, kind, message });

  const { fields, start } = splitFrontmatter(lines);
  if (isSkill) {
    if (!fields) add('problem', 1, 'frontmatter', 'SKILL.md has no frontmatter block');
    else {
      if (!fields.name) add('problem', 1, 'frontmatter', 'frontmatter has no name');
      else if (fields.name !== path.basename(docDir)) add('problem', 1, 'frontmatter', `name "${fields.name}" does not match folder "${path.basename(docDir)}"`);
      if (!fields.description) add('problem', 1, 'frontmatter', 'frontmatter has no description');
    }
  }

  // Length
  const bodyLen = lines.length - start - (lines[lines.length - 1] === '' ? 1 : 0);
  const soft = opts.maxLines || (isSkill ? 120 : 200);
  const hard = Math.round((soft * 5) / 3);
  if (bodyLen > hard) add('problem', lines.length, 'length', `${bodyLen} lines; limit is ${hard}. Move detail into separate files and point at them`);
  else if (bodyLen > soft) add('note', lines.length, 'length', `${bodyLen} lines; aim for under ${soft}`);

  // A skill's reference files name paths relative to the skill folder (the one holding SKILL.md).
  let skillRoot = null;
  for (let d = docDir; inside(root, d); d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'SKILL.md'))) {
      skillRoot = d;
      break;
    }
    if (d === root) break;
  }
  const exists = (rel) => {
    const candidates = [path.resolve(docDir, rel), path.resolve(root, rel)];
    if (skillRoot) candidates.push(path.resolve(skillRoot, rel));
    const within = candidates.filter((c) => inside(root, c));
    if (!within.length) return 'outside';
    return within.some((c) => fs.existsSync(c)) ? 'yes' : 'no';
  };
  const seenPaths = new Set();
  const reportPath = (token, lineNo) => {
    const p = looksLikePath(token);
    if (!p) return;
    const key = p.value;
    if (seenPaths.has(key)) return;
    seenPaths.add(key);
    if (p.kind === 'absolute') {
      add('note', lineNo, 'absolute-path', `\`${p.value}\` is a machine-specific path; it was not checked and will not exist elsewhere`);
      return;
    }
    const state = exists(p.value);
    if (state === 'outside') add('note', lineNo, 'outside-root', `\`${p.value}\` points outside the checked folder; not checked`);
    else if (state === 'no') add(p.kind === 'bare' ? 'note' : 'problem', lineNo, 'missing-path', `\`${p.value}\` does not exist`);
  };

  let scripts;
  let targets;
  const seenCmd = new Set();
  const checkCommand = (text, lineNo) => {
    for (const m of text.matchAll(/\b(npm|pnpm|yarn|bun) run ([A-Za-z0-9:_.-]+)/g)) {
      if (scripts === undefined) scripts = nearestPackageScripts(docDir, root);
      const key = `run ${m[2]}`;
      if (seenCmd.has(key)) continue;
      seenCmd.add(key);
      if (scripts === null) add('problem', lineNo, 'missing-command', `\`${m[0]}\` is named but there is no package.json`);
      else if (!(m[2] in scripts)) add('problem', lineNo, 'missing-command', `\`${m[0]}\`: package.json has no "${m[2]}" script`);
    }
    for (const m of text.matchAll(/(?:^|[\s;&|])make ([A-Za-z0-9_.-]+)/g)) {
      if (targets === undefined) targets = makeTargets(docDir, root);
      const key = `make ${m[1]}`;
      if (seenCmd.has(key)) continue;
      seenCmd.add(key);
      if (targets === null) add('problem', lineNo, 'missing-command', `\`make ${m[1]}\` is named but there is no Makefile`);
      else if (!targets.has(m[1])) add('problem', lineNo, 'missing-command', `\`make ${m[1]}\`: Makefile has no "${m[1]}" target`);
    }
    for (const m of text.matchAll(/(?:^|[\s;&|])(?:node|python3?|bash|sh|zsh|deno run|bun)\s+(?:--?[\w-]+\s+)*([^\s;&|]+)/g)) reportPath(m[1], lineNo);
    for (const m of text.matchAll(/(?:^|\s)(\.\.?\/[^\s;&|]+)/g)) reportPath(m[1], lineNo);
  };

  // Walk the body
  const rules = [];
  let inFence = false;
  let shoutLines = 0;
  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      checkCommand(line, lineNo);
      continue;
    }
    for (const m of line.matchAll(/`([^`]+)`/g)) {
      if (EXAMPLE.test(line.slice(0, m.index))) continue;
      if (/\s/.test(m[1])) {
        checkCommand(m[1], lineNo);
        const first = m[1].split(/\s+/)[0];
        if (first.includes('/')) reportPath(first, lineNo);
      }
      else reportPath(m[1], lineNo);
    }
    for (const m of line.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      const p = looksLikePath(m[1]) || (/^[\w.-]+$/.test(m[1]) ? { value: m[1] } : null);
      if (p) reportPath(p.value.includes('/') || p.value.startsWith('.') ? p.value : './' + p.value, lineNo);
    }
    if (/^\s*(#|\||<!--)/.test(line) || !line.trim()) continue;
    if (SHOUT.test(line)) shoutLines++;
    const text = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim();
    for (const sentence of text.split(/(?<=[.!?])\s+(?=[A-Z`])/)) {
      const tokens = contentTokens(sentence);
      if (sentence.split(/\s+/).length >= 4) rules.push({ lineNo, sentence, tokens: new Set(tokens) });
      const prose = sentence.replace(/"[^"]*"|\u201c[^\u201d]*\u201d|\*[^*]+\*|https?:\/\/\S+/g, ' ');
      const v = prose.match(VAGUE);
      if (v && !CRITERION.test(sentence.replace(v[0], ''))) {
        add('note', lineNo, 'vague', `"${v[0]}" has no test an agent could apply. Say what counts: a number, a command, or an example`);
      }
    }
  }
  if (shoutLines >= 3) add('note', 0, 'emphasis', `${shoutLines} lines lean on capitals (IMPORTANT, MUST, NEVER). Say the reason once in plain words; capitals on many rules cancel out`);

  // Duplicates and contradictions
  const share = (a, b) => [...a].filter((t) => b.has(t)).length;
  for (let i = 0; i < rules.length; i++) {
    for (let j = i + 1; j < rules.length; j++) {
      const a = rules[i];
      const b = rules[j];
      if (a.lineNo === b.lineNo) continue;
      const common = share(a.tokens, b.tokens);
      const union = a.tokens.size + b.tokens.size - common;
      if (!union) continue;
      const negA = NEGATIVE.test(a.sentence);
      const negB = NEGATIVE.test(b.sentence);
      const directive = (r, neg) => neg || POSITIVE.test(r.sentence);
      if (common >= 4 && common / union >= 0.8 && negA === negB) {
        add('note', b.lineNo, 'duplicate', `repeats line ${a.lineNo}: "${a.sentence.slice(0, 70)}"`);
      } else if (negA !== negB && directive(a, negA) && directive(b, negB) && common >= 3 && common / Math.min(a.tokens.size, b.tokens.size) >= 0.75) {
        add('problem', b.lineNo, 'contradiction', `may contradict line ${a.lineNo}: "${a.sentence.slice(0, 70)}"`);
      }
    }
  }

  findings.sort((x, y) => (x.level === y.level ? x.line - y.line : x.level === 'problem' ? -1 : 1));
  return { file: path.relative(root, abs) || path.basename(abs), lines: bodyLen, findings };
}

export function formatReport(result) {
  const problems = result.findings.filter((f) => f.level === 'problem').length;
  const notes = result.findings.length - problems;
  const out = [`${result.file}: ${problems} problem(s), ${notes} note(s), ${result.lines} lines`];
  for (const f of result.findings) {
    out.push(`${f.level === 'problem' ? 'PROBLEM' : 'note   '} ${f.line ? 'line ' + String(f.line).padEnd(4) : 'whole    '} ${f.kind}: ${f.message}`);
  }
  return out.join('\n');
}

function main(argv) {
  const args = { files: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') args.root = argv[++i];
    else if (a === '--max-lines') args.maxLines = Number(argv[++i]);
    else if (a === '--json') args.json = true;
    else if (a.startsWith('--')) return usage(`unknown option ${a}`);
    else args.files.push(a);
  }
  if (args.files.length !== 1) return usage('give one file');
  if (!fs.existsSync(args.files[0])) return usage(`no such file: ${args.files[0]}`);
  const result = checkAgentDoc(args.files[0], args);
  console.log(args.json ? JSON.stringify(result, null, 2) : formatReport(result));
  return result.findings.some((f) => f.level === 'problem') ? 1 : 0;
}

function usage(msg) {
  console.error(`${msg}\nUsage: node check-agent-doc.mjs <file.md> [--root <dir>] [--max-lines <n>] [--json]`);
  return 2;
}

if (fs.existsSync(process.argv[1] ?? '') && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}

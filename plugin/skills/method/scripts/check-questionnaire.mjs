#!/usr/bin/env node
// Checks a questionnaire written in the format in references/questionnaire.md.
// Reads only. No network.
//
// Usage: node check-questionnaire.mjs <questionnaire.md> [--json]
// Exit 0: no problems (notes may remain). Exit 1: problems. Exit 2: bad usage.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LEADING = [
  /^(don't|do not|wouldn't|shouldn't|isn't|aren't|won't|can't|couldn't) (you|it|we|they)\b/i,
  /^(do|would) you agree\b/i,
  /^(surely|obviously|clearly)\b/i,
  /\b(obviously|clearly|of course|as everyone knows|everyone agrees|it is well known|we all know|needless to say)\b/i,
  /\b(we (believe|think|feel|recommend|prefer|would like)|our preferred|the best option)\b/i,
  /\b(, right|, correct|, isn't it|, don't you think)\s*\?/i,
];
const BACK_REFERENCE = /\b(as discussed|as mentioned|as agreed|per our|the above|see above|earlier (call|thread|email|meeting)|last (call|meeting|week)|the usual|you know the)\b/i;
const DONT_KNOW = /\b(don'?t know|do not know|not sure|unsure|no opinion|can'?t say|not applicable|n\/a)\b/i;
const OTHER = /\b(other|something else|none of these|none of the above)\b/i;
const VAGUE_DEADLINE = /\b(asap|soon|when you can|whenever|at your convenience|tbd|tbc|shortly|next week|eod)\b/i;
const DATE = /\b(\d{4}-\d{2}-\d{2}|\d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{4}|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2},? \d{4})\b/i;
const COMMON_CAPS = new Set(['OK', 'ID', 'US', 'UK', 'EU', 'AM', 'PM', 'FAQ', 'PDF', 'URL', 'CEO', 'CFO', 'CTO', 'NA', 'TBD', 'AI', 'IT', 'HR', 'USD', 'GBP', 'EUR', 'UTC', 'Q1', 'Q2', 'Q3', 'Q4', 'I', 'A']);

export function parseQuestionnaire(text) {
  const lines = text.split(/\r?\n/);
  const header = {};
  const questions = [];
  let current = null;
  let inFence = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;
    const q = line.match(/^#{2,4}\s+(?:Q(?:uestion)?\s*)?(\d+)[.):]?\s+(.*)$/i);
    if (q) {
      current = { number: Number(q[1]), text: q[2].trim(), line: i + 1, options: [], fields: {}, extra: [] };
      questions.push(current);
      return;
    }
    if (/^#{1,6}\s/.test(line)) {
      if (!header.title && /^#\s/.test(line)) header.title = line.replace(/^#\s+/, '').trim();
      else current = null;
      return;
    }
    const field = line.match(/^\s*(?:\*\*)?([A-Za-z][A-Za-z ']{1,24}?)(?:\*\*)?:\s*(.+)$/);
    const option = line.match(/^\s*(?:[-*+]|\(?[a-z0-9]{1,2}[.)])\s+(?:\[[ xX]?\]\s*)?(.+)$/);
    if (current) {
      if (option) current.options.push(option[1].trim());
      else if (field) current.fields[field[1].trim().toLowerCase()] = field[2].trim();
      else if (line.trim()) current.extra.push(line.trim());
    } else if (field) {
      header[field[1].trim().toLowerCase()] = field[2].trim();
    }
  });
  return { header, questions, text };
}

function ranges(options) {
  const out = [];
  for (const o of options) {
    const m = o.replace(/[,$£€%]/g, '').match(/^\D{0,12}?(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/);
    if (m) out.push({ lo: Number(m[1]), hi: Number(m[2]), label: o });
  }
  return out;
}

export function checkQuestionnaire(text) {
  const { header, questions } = parseQuestionnaire(text);
  const findings = [];
  const add = (level, line, kind, message) => findings.push({ level, line, kind, message });
  const get = (...keys) => keys.map((k) => header[k]).find(Boolean);

  const owner = get('owner', 'from', 'send answers to', 'reply to', 'asked by');
  if (!owner) add('problem', 0, 'no-owner', 'no "Owner:" line saying who is asking and where answers go');
  const deadline = get('reply by', 'deadline', 'due', 'needed by', 'answer by');
  if (!deadline) add('problem', 0, 'no-deadline', 'no "Reply by:" line with a date');
  else if (!DATE.test(deadline) || VAGUE_DEADLINE.test(deadline)) add('problem', 0, 'vague-deadline', `"Reply by: ${deadline}" is not a date the reader can plan around`);
  if (!get('decision', 'purpose', 'what this decides')) add('problem', 0, 'no-decision', 'no "Decision:" line saying what the answers will decide');
  if (!get('time needed', 'time', 'takes')) add('note', 0, 'no-time-estimate', 'no "Time needed:" line; people answer sooner when they know the cost');
  if (!questions.length) add('problem', 0, 'no-questions', 'no questions found; each needs a heading such as "## 1. Question text?"');
  if (questions.length > 12) add('note', 0, 'too-long', `${questions.length} questions; cut to the ones whose answer changes the decision`);

  const defined = new Set();
  for (const m of text.matchAll(/\b([A-Z][A-Z0-9]{1,5})\s*\(|\(([A-Z][A-Z0-9]{1,5})\)|\b([A-Z][A-Z0-9]{1,5})\s+(?:means|stands for|is short for)\b/g)) defined.add(m[1] || m[2] || m[3]);

  for (const q of questions) {
    const t = q.text;
    const where = q.line;
    const context = q.fields.context || q.fields.background || q.fields.why;
    const marks = (t.match(/\?/g) || []).length;
    const stem = t.replace(/\bbetween\b[^?]*?\band\b/gi, ' ').replace(/\b(pros and cons|terms and conditions|research and development|profit and loss|back and forth|and\/or)\b/gi, ' ');
    if (marks > 1) add('problem', where, 'double-barrelled', `Q${q.number} asks ${marks} questions at once; split it`);
    else if (/\b(and|as well as|along with|plus)\b/i.test(stem) && /\b(and|as well as|along with|plus)\b\s+(?:\w+\s+){0,3}?(how|what|when|who|why|whether|which|do|does|did|is|are|should|would|will|can|could|if)\b/i.test(stem)) {
      add('problem', where, 'double-barrelled', `Q${q.number} joins two questions with "and"; one answer cannot cover both`);
    } else if (/\b(and|as well as)\b/i.test(stem) && q.options.length) {
      add('note', where, 'double-barrelled', `Q${q.number} contains "and"; check that one answer can cover both halves`);
    }
    for (const re of LEADING) {
      const m = t.match(re);
      if (m) {
        add('problem', where, 'leading', `Q${q.number} pushes toward an answer ("${m[0].trim()}"); ask it neutrally`);
        break;
      }
    }
    const negs = (t.match(/\b(not|no|never|without|n't|un\w{4,}|dis(?:agree|allow|approve)\w*)\b/gi) || []).length;
    if (negs >= 2) add('note', where, 'double-negative', `Q${q.number} has ${negs} negatives; restate it in the positive`);

    const back = t.match(BACK_REFERENCE);
    if (back) add('problem', where, 'needs-context', `Q${q.number} refers to "${back[0]}"; the reader was not there. State the fact in the question`);
    const acronyms = [...new Set((t.match(/\b[A-Z][A-Z0-9]{1,5}\b/g) || []).filter((a) => !COMMON_CAPS.has(a) && !defined.has(a)))];
    const explained = acronyms.filter((a) => context && new RegExp(`\\b${a}\\b`).test(context) && context.length > a.length + 20);
    const unexplained = acronyms.filter((a) => !explained.includes(a));
    if (unexplained.length) add('problem', where, 'needs-context', `Q${q.number} uses ${unexplained.join(', ')} without saying what it means`);
    if (!context && /^(is|are|should|does|do|can|will|would)?\s*(this|that|it|these|those)\b/i.test(t)) {
      add('problem', where, 'needs-context', `Q${q.number} starts with "${t.split(/\s+/).slice(0, 2).join(' ')}" and has no "Context:" line saying what that is`);
    }
    if (!/\?\s*$/.test(t) && !/^(describe|list|tell|give|name|rank|choose|pick|select|explain)\b/i.test(t)) add('note', where, 'not-a-question', `Q${q.number} heading is not phrased as a question or instruction`);

    if (q.options.length === 1) add('problem', where, 'one-option', `Q${q.number} offers a single option`);
    if (q.options.length >= 2) {
      const yesNo = q.options.filter((o) => !DONT_KNOW.test(o)).every((o) => /^(yes|no)\b/i.test(o));
      if (!q.options.some((o) => DONT_KNOW.test(o))) add('problem', where, 'no-dont-know', `Q${q.number} has no "Don't know" option; people without an answer will guess`);
      const rs = ranges(q.options);
      const scale = rs.length >= 2 || q.options.every((o) => /^\d+\b/.test(o));
      if (!yesNo && !scale && !q.options.some((o) => OTHER.test(o))) add('problem', where, 'no-other', `Q${q.number} has no "Other" option; the list may not cover the reader's case`);
      for (let i = 0; i < rs.length; i++) {
        for (let j = i + 1; j < rs.length; j++) {
          if (rs[i].lo <= rs[j].hi && rs[j].lo <= rs[i].hi) add('problem', where, 'overlapping-options', `Q${q.number} options "${rs[i].label}" and "${rs[j].label}" overlap`);
        }
      }
      const seen = new Set();
      for (const o of q.options) {
        const k = o.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (seen.has(k)) add('problem', where, 'duplicate-option', `Q${q.number} lists "${o}" twice`);
        seen.add(k);
      }
    }
  }
  findings.sort((x, y) => (x.level === y.level ? x.line - y.line : x.level === 'problem' ? -1 : 1));
  return { questions: questions.length, findings };
}

export function formatReport(file, result) {
  const problems = result.findings.filter((f) => f.level === 'problem').length;
  const out = [`${file}: ${result.questions} question(s), ${problems} problem(s), ${result.findings.length - problems} note(s)`];
  for (const f of result.findings) {
    out.push(`${f.level === 'problem' ? 'PROBLEM' : 'note   '} ${f.line ? 'line ' + String(f.line).padEnd(4) : 'header   '} ${f.kind}: ${f.message}`);
  }
  return out.join('\n');
}

function main(argv) {
  const json = argv.includes('--json');
  const unknown = argv.find((a) => a.startsWith('--') && a !== '--json');
  const files = argv.filter((a) => !a.startsWith('--'));
  const usage = 'Usage: node check-questionnaire.mjs <questionnaire.md> [--json]';
  if (unknown || files.length !== 1) {
    console.error(`${unknown ? 'unknown option ' + unknown : 'give one file'}\n${usage}`);
    return 2;
  }
  if (!fs.existsSync(files[0])) {
    console.error(`no such file: ${files[0]}\n${usage}`);
    return 2;
  }
  const result = checkQuestionnaire(fs.readFileSync(files[0], 'utf8'));
  console.log(json ? JSON.stringify(result, null, 2) : formatReport(path.basename(files[0]), result));
  return result.findings.some((f) => f.level === 'problem') ? 1 : 0;
}

if (fs.existsSync(process.argv[1] ?? '') && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}

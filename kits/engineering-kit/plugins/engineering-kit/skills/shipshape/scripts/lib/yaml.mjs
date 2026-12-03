// A reader for the part of YAML that CI workflow files and pnpm lockfiles use: block maps and
// lists, quoted and plain scalars, block text (| and >), and one-line or bracketed flow values.
// Anchors, aliases, tags and multiple documents are refused with YamlUnsupported so a caller can
// report "could not read" instead of guessing.

export class YamlUnsupported extends Error {}

// Line numbers of each key, for reporting. Read with linesOf(map)[key].
const LINES = Symbol('lines');
export const linesOf = (map) => (map && map[LINES]) || {};

function stripComment(text) {
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\' && quote === '"') i++;
      else if (ch === quote) { if (quote === "'" && text[i + 1] === "'") i++; else quote = null; }
    } else if ((ch === '"' || ch === "'") && (i === 0 || /[\s[{,:(=!]/.test(text[i - 1]))) quote = ch;
    else if (ch === '#' && (i === 0 || /\s/.test(text[i - 1]))) return text.slice(0, i);
  }
  return text;
}

function scalar(text) {
  const t = text.trim();
  if (t === '' || t === '~' || t === 'null') return null;
  if (t[0] === '"' && t.endsWith('"') && t.length >= 2) {
    return t.slice(1, -1).replace(/\\(["\\/nrt0 ])/g, (m, c) => ({ n: '\n', r: '\r', t: '\t', 0: '\0' }[c] ?? c));
  }
  if (t[0] === "'" && t.endsWith("'") && t.length >= 2) return t.slice(1, -1).replace(/''/g, "'");
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (/^-?\d+$/.test(t) && t.length < 16) return Number(t);
  return t;
}

// Finds "key: rest" at the top level of one line. Returns null when the line is not a map entry.
function splitKey(text) {
  if (text[0] === '[' || text[0] === '{') return null;
  let i = 0;
  if (text[0] === '"' || text[0] === "'") {
    const q = text[0];
    i = 1;
    while (i < text.length && text[i] !== q) { if (text[i] === '\\' && q === '"') i++; i++; }
    if (i >= text.length) return null;
    i++;
    if (text[i] !== ':' || (i + 1 < text.length && text[i + 1] !== ' ')) return null;
    return { key: scalar(text.slice(0, i)), rest: text.slice(i + 1).trim() };
  }
  let quote = null;
  for (; i < text.length; i++) {
    const ch = text[i];
    if (quote) { if (ch === quote) quote = null; continue; }
    if ((ch === '"' || ch === "'") && i > 0 && /[\s([{,=]/.test(text[i - 1])) { quote = ch; continue; }
    if (ch === ':' && (i + 1 === text.length || text[i + 1] === ' ')) {
      if (i === 0) return null;
      return { key: text.slice(0, i).trim(), rest: text.slice(i + 1).trim() };
    }
  }
  return null;
}

function parseFlow(text) {
  let i = 0;
  const ws = () => { while (i < text.length && /\s/.test(text[i])) i++; };
  function value(stops) {
    ws();
    if (text[i] === '[') {
      i++; const out = [];
      for (;;) { ws(); if (text[i] === ']') { i++; return out; } out.push(value(',]')); ws(); if (text[i] === ',') i++; else if (text[i] !== ']') throw new YamlUnsupported('Unclosed [ in a one-line list.'); }
    }
    if (text[i] === '{') {
      i++; const out = {};
      for (;;) {
        ws(); if (text[i] === '}') { i++; return out; }
        const key = value(':,}'); ws();
        if (text[i] === ':') { i++; out[String(key)] = value(',}'); } else out[String(key)] = null;
        ws(); if (text[i] === ',') i++; else if (text[i] !== '}') throw new YamlUnsupported('Unclosed { in a one-line map.');
      }
    }
    if (text[i] === '"' || text[i] === "'") {
      const q = text[i]; const start = i; i++;
      while (i < text.length && text[i] !== q) { if (text[i] === '\\' && q === '"') i++; i++; }
      i++;
      return scalar(text.slice(start, i));
    }
    const start = i;
    while (i < text.length && !(stops.includes(text[i]) && (text[i] !== ':' || i + 1 >= text.length || /[\s]/.test(text[i + 1])))) i++;
    return scalar(text.slice(start, i));
  }
  const v = value('');
  return v;
}

const balanced = (text) => {
  let depth = 0; let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) { if (ch === '\\' && quote === '"') i++; else if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') depth--;
  }
  return depth <= 0;
};

export function parseYaml(source) {
  const raw = source.replace(/^﻿/, '').split(/\r?\n/);
  const lines = raw.map((r, n) => {
    const text = stripComment(r).trimEnd();
    const indent = text.length - text.trimStart().length;
    if (/^\s*\t/.test(r) && text.trim() !== '') throw new YamlUnsupported(`Line ${n + 1} is indented with a tab.`);
    return { indent, text: text.trim(), n: n + 1 };
  });
  let pos = 0;
  let docs = 0;
  let started = false;
  const peek = () => {
    while (pos < lines.length) {
      const l = lines[pos];
      if (l.text === '') { pos++; continue; }
      if (l.indent === 0 && (l.text === '---' || l.text.startsWith('--- '))) { if (++docs > 1 || started || l.text !== '---') throw new YamlUnsupported('More than one document, or content on the --- line.'); pos++; continue; }
      if (l.indent === 0 && l.text === '...') { pos = lines.length; return null; }
      started = true;
      return l;
    }
    return null;
  };
  const isItem = (l) => l.text === '-' || l.text.startsWith('- ');

  function blockText(header, parentIndent) {
    const m = /^([|>])([+-]?)(\d?)([+-]?)$/.exec(header);
    if (!m) throw new YamlUnsupported(`Cannot read block text header "${header}".`);
    const chomp = m[2] || m[4];
    const body = [];
    let indent = m[3] ? parentIndent + Number(m[3]) : null;
    while (pos < raw.length) {
      const r = raw[pos];
      if (r.trim() === '') { body.push(''); pos++; continue; }
      const ind = r.length - r.trimStart().length;
      if (indent === null) { if (ind <= parentIndent) break; indent = ind; }
      if (ind < indent) break;
      body.push(r.slice(indent)); pos++;
    }
    while (body.length && body[body.length - 1] === '') body.pop();
    let text = m[1] === '|' ? body.join('\n') : body.join('\n').replace(/([^\n])\n(?=[^\n\s])/g, '$1 ');
    if (chomp !== '-' && body.length) text += '\n';
    return text;
  }

  function valueFrom(rest, indent, line) {
    if (rest[0] === '|' || rest[0] === '>') return blockText(rest, indent);
    if (rest[0] === '&' || (rest[0] === '*' && rest.length > 1 && !/^\*[\s.*]/.test(rest)) || (rest[0] === '!' && rest[1] !== '=')) throw new YamlUnsupported(`Line ${line.n} uses an anchor, alias or tag.`);
    if (rest[0] === '[' || rest[0] === '{') {
      let text = rest;
      while (!balanced(text)) {
        if (pos >= lines.length) throw new YamlUnsupported(`Line ${line.n} opens a bracket that never closes.`);
        text += ` ${lines[pos].text}`; pos++;
      }
      return parseFlow(text);
    }
    let text = rest;
    const quoted = rest[0] === '"' || rest[0] === "'";
    if (!quoted) {
      for (let next = peek(); next && next.indent > indent && !splitKey(next.text) && !isItem(next); next = peek()) { text += ` ${next.text}`; pos++; }
    }
    return scalar(text);
  }

  function block(indent) {
    const first = peek();
    return isItem(first) ? list(indent) : map(indent);
  }

  function list(indent) {
    const out = [];
    for (let l = peek(); l && l.indent === indent && isItem(l); l = peek()) {
      const rest = l.text.slice(1).trimStart();
      const childIndent = indent + (l.text.length - rest.length);
      if (rest === '') {
        pos++;
        const next = peek();
        out.push(next && next.indent > indent ? block(next.indent) : null);
      } else if (isItem({ text: rest }) || splitKey(rest)) {
        // "- key: value" starts a map (or a nested list) whose first line shares the dash's line.
        lines[pos] = { indent: childIndent, text: rest, n: l.n };
        out.push(block(childIndent));
      } else { pos++; out.push(valueFrom(rest, indent, l)); }
    }
    const after = peek();
    if (after && after.indent > indent) throw new YamlUnsupported(`Line ${after.n} is indented further than the list it follows.`);
    return out;
  }

  function map(indent) {
    const out = {};
    const where = {};
    Object.defineProperty(out, LINES, { value: where });
    for (let l = peek(); l && l.indent === indent && !isItem(l); l = peek()) {
      const kv = splitKey(l.text);
      if (!kv) throw new YamlUnsupported(`Line ${l.n} is not "key: value".`);
      if (kv.key === '<<') throw new YamlUnsupported(`Line ${l.n} uses a merge key.`);
      pos++;
      where[kv.key] = l.n;
      if (kv.rest === '') {
        const next = peek();
        if (next && next.indent > indent) out[kv.key] = block(next.indent);
        else if (next && next.indent === indent && isItem(next)) out[kv.key] = list(indent);
        else out[kv.key] = null;
      } else out[kv.key] = valueFrom(kv.rest, indent, l);
    }
    const after = peek();
    if (after && after.indent > indent) throw new YamlUnsupported(`Line ${after.n} is indented further than the map it follows.`);
    return out;
  }

  const first = peek();
  if (!first) return null;
  const result = block(first.indent);
  const left = peek();
  if (left) throw new YamlUnsupported(`Line ${left.n} could not be placed in the structure.`);
  return result;
}

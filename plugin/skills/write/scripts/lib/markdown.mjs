// Markdown reader for the prose instrument.
// Turns Markdown, MDX or plain text into units of prose with line numbers.
// It drops what is not prose (front matter, code, URLs, HTML, table structure)
// and keeps blockquotes apart so quoted material is reported, not scored.

// Private-use placeholders. None of them is a letter, so word and syllable
// counting skip them, but a sentence such as "Run `x`." still ends normally.
export const CODE = '\uE000'; // an inline code span
export const MASK = '\uE001'; // one character of inline quoted text (masked copy only)
export const LINK = '\uE002'; // follows the text of a link or footnote reference
export const URL = '\uE003'; // a bare URL or e-mail address

const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
const HR = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
const ATX = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const LIST = /^(\s*)(?:[-*+]|\d{1,9}[.)])\s+(.*)$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const LINK_DEF = /^\s{0,3}\[[^\]]+\]:\s+\S+/;
const MDX_LINE = /^(?:import\s.+\sfrom\s+['"][^'"]+['"]|import\s+['"][^'"]+['"]|export\s+(?:const|let|default|function)\b.*);?\s*$/;
const RAW_HTML_OPEN = /^\s*<(script|style|pre|svg)\b/i;
const BOLD_LABEL = /^\s*(?:(?:[-*+]|\d{1,9}[.)])\s+)?(?:\*\*|__)([^*_\n]{1,48}?)(?::(?:\*\*|__)|(?:\*\*|__):|(?:\*\*|__)\s+[-\u2013\u2014]\s)/;

/** Remove inline Markdown from one line, leaving readable text and placeholders. */
// Removes HTML comments and tags so prose can be measured. It is not a sanitiser and its result is never
// rendered. It scans rather than substitutes, and repeats until nothing changes, so removing one tag cannot
// leave another assembled from its neighbours. A comment opener with no closer is dropped on its own.
function stripMarkup(text) {
  let s = text;
  for (let before = null; before !== s;) {
    before = s;
    let out = '';
    for (let i = 0; i < s.length;) {
      if (s[i] !== '<') { out += s[i++]; continue; }
      if (s.startsWith('<!--', i)) {
        const a = s.indexOf('-->', i + 4);
        const b = s.indexOf('--!>', i + 4);
        if (a === -1 && b === -1) { i += 4; continue; }
        i = b !== -1 && (a === -1 || b < a) ? b + 4 : a + 3;
        continue;
      }
      const name = s[i + 1] === '/' ? s[i + 2] : s[i + 1];
      const close = s.indexOf('>', i + 1);
      const nested = s.indexOf('<', i + 1);
      if (name && /[A-Za-z]/.test(name) && close !== -1 && (nested === -1 || nested > close)) { i = close + 1; continue; }
      out += s[i++];
    }
    s = out;
  }
  return s;
}

export function cleanInline(line) {
  let s = line;
  s = s.replace(/(`+)(?!`)(.+?)\1(?!`)/g, CODE);
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/!\[[^\]]*\]\[[^\]]*\]/g, '');
  s = s.replace(/\[\^[^\]]+\]/g, LINK);
  s = s.replace(/\[([^\]]+)\]\((?:[^()\s]|\([^()]*\))*(?:\s+"[^"]*")?\)/g, `$1${LINK}`);
  s = s.replace(/\[([^\]]+)\]\[[^\]]*\]/g, `$1${LINK}`);
  s = s.replace(/<(?:https?:\/\/[^>\s]+|[^@\s<>]+@[^>\s]+)>/g, URL);
  s = s.replace(/\b(?:https?:\/\/|www\.)[^\s<>]+/g, (m) => {
    const tail = /[.,;:!?)\]'"]+$/.exec(m);
    return URL + (tail ? tail[0] : '');
  });
  s = s.replace(/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g, URL);
  s = stripMarkup(s);
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&(?:[a-z]+|#\d+);/gi, ' ');
  s = s.replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '$2');
  s = s.replace(/(?<![\w*])\*(?=\S)([^*]+?)(?<=\S)\*(?![\w*])/g, '$1');
  s = s.replace(/(?<![\w_])_(?=\S)([^_]+?)(?<=\S)_(?![\w_])/g, '$1');
  s = s.replace(/~~(?=\S)(.+?)(?<=\S)~~/g, '$1');
  s = s.replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, '$1');
  return s.replace(/[ \t]+/g, ' ').trim();
}

/** Copy of `text` with inline quoted spans blanked, same length, so offsets agree. */
export function maskQuoted(text) {
  const blank = (m, open, body, close) => open + MASK.repeat(body.length) + close;
  let s = text.replace(/(")([^"\n]{1,240}?)(")/g, blank);
  s = s.replace(/(\u201C)([^\u201D\n]{1,240}?)(\u201D)/g, blank);
  s = s.replace(/(\u2018)([^\u2019\n]{2,120}?)(\u2019)(?![A-Za-z])/g, blank);
  s = s.replace(/(^|[\s(\[])'([^'\n]{2,80}?)'(?=[\s.,;:!?)\]]|$)/g,
    (m, pre, body) => `${pre}'${MASK.repeat(body.length)}'`);
  return s;
}

// Typographic apostrophes read as straight ones, so one pattern covers "isn't" however it was typed.
export const straighten = (text) => text.replace(/(?<=\p{L})\u2019(?=\p{L})/gu, "'");

function makeUnit(type, parts, extra = {}) {
  const lines = [];
  let text = '';
  for (const part of parts) {
    if (!part.text) continue;
    if (text) text += ' ';
    lines.push([text.length, part.line]);
    text += part.text;
  }
  if (!text) return null;
  return { type, line: lines[0][1], text, masked: straighten(maskQuoted(text)), lines, ...extra };
}

/** Line number of a character offset inside a unit. */
export function lineAt(unit, offset) {
  let line = unit.line;
  for (const [start, n] of unit.lines) {
    if (start > offset) break;
    line = n;
  }
  return line;
}

function splitRow(line) {
  const coded = line.replace(/(`+)(?!`)(.+?)\1(?!`)/g, (m) => m.replace(/\|/g, '\u0000'));
  let cells = coded.split(/(?<!\\)\|/);
  if (cells.length && !cells[0].trim()) cells = cells.slice(1);
  if (cells.length && !cells[cells.length - 1].trim()) cells = cells.slice(0, -1);
  return cells.map((c) => c.replace(/\u0000/g, '|'));
}

/**
 * Parse a document.
 * Returns { units, quotes, skipped } where a unit is
 * { type: 'paragraph'|'heading'|'list'|'cell', line, text, masked, lines, level?, label? }.
 */
export function parseMarkdown(source) {
  const src = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const rows = src.split('\n');
  const units = [];
  const quotes = [];
  const skipped = { frontMatter: 0, codeBlocks: 0, codeLines: 0, htmlBlocks: 0, tables: 0 };
  const push = (unit) => { if (unit) units.push(unit); };

  let i = 0;
  if (/^(---|\+\+\+)\s*$/.test(rows[0] ?? '')) {
    const fence = rows[0].trim();
    let end = -1;
    for (let j = 1; j < rows.length; j++) {
      if (rows[j].trim() === fence || (fence === '---' && rows[j].trim() === '...')) { end = j; break; }
    }
    if (end > 0) { skipped.frontMatter = end + 1; i = end + 1; }
  }

  let para = [];
  let item = null; // open list item: { parts, raw }
  let inList = false;
  const flushPara = () => {
    if (!para.length) return;
    const label = BOLD_LABEL.exec(para[0].raw);
    const asked = /^\s*(?:\*\*|__)([^*_\n]{2,60}\?)(?:\*\*|__)\s+\S/.exec(para[0].raw);
    push(makeUnit('paragraph', para, { ...(label ? { label: label[1] } : {}), ...(asked ? { boldQuestion: asked[1] } : {}) }));
    para = [];
  };
  const flushItem = () => {
    if (!item) return;
    const label = BOLD_LABEL.exec(item.raw);
    push(makeUnit('list', item.parts, label ? { label: label[1] } : {}));
    item = null;
  };
  const flush = () => { flushPara(); flushItem(); };

  for (; i < rows.length; i++) {
    const raw = rows[i];
    const n = i + 1;

    const fence = FENCE.exec(raw);
    if (fence) {
      flush();
      const mark = fence[1][0];
      const size = fence[1].length;
      const close = new RegExp(`^\\s{0,3}${mark === '`' ? '`' : '~'}{${size},}\\s*$`);
      let j = i + 1;
      while (j < rows.length && !close.test(rows[j])) j++;
      skipped.codeBlocks++;
      skipped.codeLines += Math.max(0, j - i - 1);
      i = j;
      continue;
    }
    if (/^\s*<!--/.test(raw) && !/--!?>/.test(raw)) {
      flush();
      while (i < rows.length && !/--!?>/.test(rows[i])) i++;
      skipped.htmlBlocks++;
      continue;
    }
    const html = RAW_HTML_OPEN.exec(raw);
    if (html) {
      flush();
      const close = new RegExp(`</${html[1]}\\s*>`, 'i');
      while (i < rows.length && !close.test(rows[i])) i++;
      skipped.htmlBlocks++;
      continue;
    }
    if (!raw.trim()) { flush(); continue; }
    if (LINK_DEF.test(raw) || MDX_LINE.test(raw)) { flush(); continue; }

    if (/^(?: {4,}|\t)/.test(raw) && !para.length && !item && !inList) {
      skipped.codeLines++;
      continue;
    }

    const atx = ATX.exec(raw);
    if (atx) {
      flush();
      inList = false;
      push(makeUnit('heading', [{ line: n, text: cleanInline(atx[2]) }], { level: atx[1].length, raw: atx[2] }));
      continue;
    }
    if (/^\s{0,3}(=+|-+)\s*$/.test(raw) && para.length === 1 && !item) {
      const level = raw.trim()[0] === '=' ? 1 : 2;
      const only = para[0];
      para = [];
      push(makeUnit('heading', [only], { level, raw: only.raw }));
      continue;
    }
    if (HR.test(raw)) { flush(); continue; }

    const quote = QUOTE.exec(raw);
    if (quote) {
      flush();
      const parts = [];
      while (i < rows.length) {
        const q = QUOTE.exec(rows[i]);
        if (!q) break;
        parts.push({ line: i + 1, text: cleanInline(q[1].replace(/^\[![A-Z]+\]\s*/, '')) });
        i++;
      }
      i--;
      const unit = makeUnit('quote', parts);
      if (unit) quotes.push(unit);
      continue;
    }

    if (raw.includes('|') && i + 1 < rows.length && rows[i + 1].includes('-') && TABLE_RULE.test(rows[i + 1]) && !item) {
      flush();
      skipped.tables++;
      let j = i;
      while (j < rows.length && rows[j].trim() && rows[j].includes('|')) {
        if (j !== i + 1) {
          for (const cell of splitRow(rows[j])) {
            push(makeUnit('cell', [{ line: j + 1, text: cleanInline(cell) }], { header: j === i }));
          }
        }
        j++;
      }
      i = j - 1;
      continue;
    }

    const li = LIST.exec(raw);
    if (li && !(para.length && /^\s*\d/.test(raw) && !/^\s*1[.)]/.test(raw))) {
      flush();
      inList = true;
      const body = li[2].replace(/^\[[ xX]\]\s+/, '');
      item = { raw, parts: [{ line: n, text: cleanInline(body) }] };
      continue;
    }
    if (item) {
      item.parts.push({ line: n, text: cleanInline(raw) });
      continue;
    }
    if (!/^\s/.test(raw)) inList = false;
    para.push({ line: n, text: cleanInline(raw), raw });
  }
  flush();
  return { units, quotes, skipped };
}

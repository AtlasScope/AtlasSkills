import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, cleanInline, lineAt, maskQuoted, parseMarkdown } from '../scripts/prose.mjs';

const DOC = `---
title: A very seamless title
tags: [robust]
---

# First heading

Intro paragraph with \`very_inline_code\` and a [link text](https://example.com/very/seamless) in it.
It continues on a second line.

\`\`\`js
// It's worth noting that this is very robust code
const seamless = true;
\`\`\`

- First item
- Second item that
  wraps onto another line

> A quoted line that is very seamless.
> It carries on.

| Name | What it does |
|---|---|
| \`alpha\` | Runs the first step. |
| beta | Runs the second step. |

<div class="very">Inline <b>HTML</b> stays as text.</div>

<!-- a comment that is very
seamless -->

Setext heading
--------------

Last paragraph. See <https://example.com/robust> or mail someone@example.com.

[ref]: https://example.com/seamless
`;

test('parseMarkdown: unit types and line numbers', () => {
  const { units, quotes, skipped } = parseMarkdown(DOC);
  const types = units.map((u) => `${u.type}@${u.line}`);
  assert.deepEqual(types, [
    'heading@6', 'paragraph@8', 'list@16', 'list@17',
    'cell@23', 'cell@23', 'cell@25', 'cell@25', 'cell@26', 'cell@26',
    'paragraph@28', 'heading@33', 'paragraph@36',
  ]);
  assert.equal(skipped.frontMatter, 4);
  assert.equal(skipped.codeBlocks, 1);
  assert.equal(skipped.tables, 1);
  assert.equal(quotes.length, 1);
  assert.equal(quotes[0].line, 20);
  assert.match(quotes[0].text, /^A quoted line .* carries on\.$/);
});

test('parseMarkdown: code, URLs, HTML tags and front matter never reach the text', () => {
  const { units } = parseMarkdown(DOC);
  const all = units.map((u) => u.text).join('\n');
  for (const gone of ['very_inline_code', 'example.com', 'const seamless', 'title:', '<div', '<b>', 'a comment', '---', '|']) {
    assert.ok(!all.includes(gone), `${gone} should be stripped`);
  }
  assert.match(all, /Inline HTML stays as text\./);
  assert.match(all, /link text/);
});

test('parseMarkdown: a wrapped paragraph keeps the line of each part', () => {
  const { units } = parseMarkdown(DOC);
  const para = units.find((u) => u.type === 'paragraph');
  assert.equal(lineAt(para, 0), 8);
  assert.equal(lineAt(para, para.text.indexOf('It continues')), 9);
  const item = units.filter((u) => u.type === 'list')[1];
  assert.equal(item.text, 'Second item that wraps onto another line');
});

test('nothing in code, front matter, quotes or URLs is scored', () => {
  const { findings, stats } = analyse(DOC);
  assert.deepEqual(findings.filter((f) => f.severity !== 'info').map((f) => f.rule), []);
  assert.equal(stats.quotedBlocks, 1);
  assert.equal(stats.quotedWords, 10);
});

test('cleanInline: emphasis, images, footnotes and escapes', () => {
  assert.equal(cleanInline('Some **bold** and _soft_ words ![alt](x.png) here\\.'), 'Some bold and soft words here.');
  assert.equal(cleanInline('snake_case_name stays').includes('snake_case_name'), true);
  assert.equal(cleanInline('See the note[^1].').replace(/[-]/g, ''), 'See the note.');
});

test('maskQuoted: quoted spans are blanked at the same length', () => {
  const text = 'They wrote "it is very seamless" and “very robust” on the box, the users\' files and the admins\' notes.';
  const masked = maskQuoted(text);
  assert.equal(masked.length, text.length);
  assert.ok(!/very|seamless|robust/.test(masked));
  assert.match(masked, /users' files and the admins' notes/);
});

test('plain text works without Markdown', () => {
  const { stats } = analyse('This is a plain file. It has two sentences.\n\nAnd a second paragraph here.');
  assert.equal(stats.sentences, 3);
  assert.equal(stats.paragraphs, 2);
});

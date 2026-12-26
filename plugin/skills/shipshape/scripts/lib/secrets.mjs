// Finds things shaped like credentials and keeps them out of output.
// A pattern scan: it knows key shapes, it cannot tell whether a key is live.
import { createHash } from 'node:crypto';

// `keep` is how many leading characters are safe to show because they are the public prefix of the format.
const RULES = [
  { id: 'private-key', name: 'private key block', keep: 0, re: /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/g },
  { id: 'aws-access-key-id', name: 'AWS access key ID', keep: 4, re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: 'github-token', name: 'GitHub token', keep: 4, re: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g },
  { id: 'github-fine-grained-token', name: 'GitHub fine-grained token', keep: 11, re: /\bgithub_pat_[A-Za-z0-9_]{40,}\b/g },
  { id: 'slack-token', name: 'Slack token', keep: 5, re: /\bxox[abeprs]-[A-Za-z0-9-]{10,}\b/g },
  { id: 'stripe-live-key', name: 'Stripe live key', keep: 8, re: /\b[sr]k_live_[A-Za-z0-9]{16,}\b/g },
  { id: 'google-api-key', name: 'Google API key', keep: 4, re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: 'npm-token', name: 'npm token', keep: 4, re: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { id: 'anthropic-key', name: 'Anthropic API key', keep: 7, re: /\bsk-ant-[A-Za-z0-9_-]{20,}/g },
  { id: 'openai-key', name: 'OpenAI API key', keep: 3, re: /\bsk-(?:(?:proj|svcacct|admin)-(?=[A-Za-z_-]*\d)[A-Za-z0-9_-]{32,}|[A-Za-z0-9]{32,}\b)/g },
];

// scheme://user:password@host
const URL_CREDENTIALS = /\b([a-z][a-z0-9+.-]*:\/\/[^\s/:@'"]+):([^\s/@'"]{3,})@/gi;
// name = "value" where the name says it is a secret. Reported as possible, never as certain.
const ASSIGNMENT = /\b([A-Za-z0-9_.-]*(?:password|passwd|secret|token|api[_-]?key|apikey|private[_-]?key|access[_-]?key|auth[_-]?key)[A-Za-z0-9_]*)(["']?\s*[:=]\s*)(["'])([^"'\s]{12,})\3/gi;
// A password position holding a variable reference or the bare word, not a value: $PASS, ${PASS}, %PASS%, <pass>, {{ pass }}, user:password@.
const REFERENCE = /^(?:\$[A-Za-z_{(]|[%<{[]|\*+$|x+$|(?:password|passwd|pass|pwd|secret|token|credentials?)$)/i;
const PLACEHOLDER = /example|changeme|change[_-]me|placeholder|dummy|sample|your[_-]|xxxx|\*\*\*|<|\$\{|\{\{|process\.env|redacted|todo|fake|not[_-]?a[_-]?real/i;

function entropy(s) {
  const counts = new Map();
  for (const ch of s) counts.set(ch, (counts.get(ch) || 0) + 1);
  let h = 0;
  for (const c of counts.values()) { const p = c / s.length; h -= p * Math.log2(p); }
  return h;
}

function looksRandom(value) {
  if (PLACEHOLDER.test(value)) return false;
  if (!/[0-9]/.test(value) || !/[A-Za-z]/.test(value)) return false;
  return entropy(value) >= 3.2;
}

export function mask(value, keep = 0) {
  return `${value.slice(0, keep)}[redacted, ${value.length} characters]`;
}

export const fingerprint = (value) => createHash('sha256').update(value).digest('hex').slice(0, 12);

// Returns [{ rule, name, certain, value, shown }] for one line of text. `value` must never be printed.
export function findSecrets(line) {
  if (line.length > 4000) line = line.slice(0, 4000);
  const hits = [];
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    for (const m of line.matchAll(rule.re)) {
      hits.push({ rule: rule.id, name: rule.name, certain: true, value: m[0], shown: rule.id === 'private-key' ? 'private key header' : mask(m[0], rule.keep) });
    }
  }
  for (const m of line.matchAll(URL_CREDENTIALS)) {
    if (PLACEHOLDER.test(m[2]) || REFERENCE.test(m[2])) continue;
    hits.push({ rule: 'url-password', name: 'password inside a URL', certain: true, value: m[2], shown: mask(m[2]) });
  }
  for (const m of line.matchAll(ASSIGNMENT)) {
    const value = m[4];
    if (!looksRandom(value)) continue;
    if (hits.some((h) => value.includes(h.value) || h.value.includes(value))) continue;
    hits.push({ rule: 'named-secret', name: `value assigned to "${m[1]}"`, certain: false, value, shown: mask(value) });
  }
  return hits;
}

// Replaces anything secret-shaped in a string. Applied to every string the scripts print.
export function redact(text) {
  if (typeof text !== 'string' || text.length === 0) return text;
  let out = text;
  for (const rule of RULES) {
    if (rule.id === 'private-key') continue;
    rule.re.lastIndex = 0;
    out = out.replace(rule.re, (m) => mask(m, rule.keep));
  }
  out = out.replace(URL_CREDENTIALS, (m, head, pass) => (PLACEHOLDER.test(pass) || REFERENCE.test(pass) ? m : `${head}:${mask(pass)}@`));
  out = out.replace(ASSIGNMENT, (m, name, sep, quote, value) => (looksRandom(value) ? `${name}${sep}${quote}${mask(value)}${quote}` : m));
  return out;
}

export function redactDeep(value) {
  if (typeof value === 'string') return redact(value);
  if (Array.isArray(value)) return value.map(redactDeep);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[redact(k)] = redactDeep(v);
    return out;
  }
  return value;
}

// Preloaded by the tests (node --import) so --online can be exercised with no network.
// Answers like api.osv.dev and registry.npmjs.org for a handful of made-up facts, and logs every request.
import { appendFileSync } from 'node:fs';

const old = new Date(Date.now() - 5 * 365 * 86400000).toISOString();
const recent = new Date(Date.now() - 20 * 86400000).toISOString();
const VULNS = { 'lodash@4.17.20': ['GHSA-test-0001', 'GHSA-test-0002'], 'ms@2.0.0': ['GHSA-test-0003'], 'requests@2.19.0': ['PYSEC-test-9'] };
const DETAILS = {
  'GHSA-test-0001': { id: 'GHSA-test-0001', summary: 'Command injection in template', database_specific: { severity: 'HIGH' }, affected: [{ package: { name: 'lodash', ecosystem: 'npm' }, ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, { fixed: '4.17.21' }] }] }] },
  'GHSA-test-0002': { id: 'GHSA-test-0002', summary: 'Withdrawn duplicate', withdrawn: recent },
  'GHSA-test-0003': { id: 'GHSA-test-0003', summary: 'Slow regular expression', affected: [{ package: { name: 'ms', ecosystem: 'npm' }, ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, { fixed: '2.0.1' }] }] }] },
  'PYSEC-test-9': { id: 'PYSEC-test-9', summary: 'Header leak on redirect', affected: [{ package: { name: 'requests', ecosystem: 'PyPI' }, ranges: [{ type: 'ECOSYSTEM', events: [{ introduced: '0' }, { fixed: '2.20.0' }] }] }] },
};
const PACKUMENTS = {
  express: { 'dist-tags': { latest: '5.1.0' }, time: { '5.1.0': recent }, versions: { '4.17.1': {} } },
  lodash: { 'dist-tags': { latest: '4.17.21' }, time: { '4.17.21': old }, versions: { '4.17.20': {} } },
  'left-pad': { 'dist-tags': { latest: '1.3.0' }, time: { '1.3.0': old }, versions: { '1.3.0': { deprecated: 'use String.prototype.padStart()' } } },
};
const json = (body, status = 200) => ({ ok: status === 200, status, json: async () => body });

globalThis.fetch = async (url, options = {}) => {
  appendFileSync(process.env.STUB_FETCH_LOG, `${options.method || 'GET'} ${url} ${options.body || ''}\n`);
  if (process.env.STUB_FETCH_FAIL) throw new Error('getaddrinfo ENOTFOUND');
  if (url === 'https://api.osv.dev/v1/querybatch') {
    const { queries } = JSON.parse(options.body);
    return json({ results: queries.map((q) => ({ vulns: (VULNS[`${q.package.name}@${q.version}`] || []).map((id) => ({ id, modified: recent })) })) });
  }
  if (url.startsWith('https://api.osv.dev/v1/vulns/')) return json(DETAILS[decodeURIComponent(url.split('/').pop())] || {}, DETAILS[decodeURIComponent(url.split('/').pop())] ? 200 : 404);
  if (url.startsWith('https://registry.npmjs.org/')) { const name = decodeURIComponent(url.slice('https://registry.npmjs.org/'.length)); return PACKUMENTS[name] ? json(PACKUMENTS[name]) : json({}, 404); }
  throw new Error(`unexpected request to ${url}`);
};

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeWalkthrough, validateSteps } from '../scripts/make-walkthrough.mjs';

const script = fileURLToPath(new URL('../scripts/make-walkthrough.mjs', import.meta.url));
const SECRET = 'value-' + 'that-must-never-appear-0042';
const steps = () => ({
  title: "Set up the shop's accounts",
  steps: [
    { id: 'api-key', title: 'Create an API key', instructions: ["Open the provider's dashboard.", 'Create a key; copy it.'], url: 'https://dashboard.example.org/keys', secret: { name: 'SHOP_API_KEY', save_to: '.env.local' }, verify: '[ "${#SHOP_API_KEY}" -ge 12 ]', hint: 'Keys are at least 12 characters.' },
    { id: 'dns', title: 'Add the DNS record', instructions: ['Add the TXT record at your domain company.'] },
    { id: 'creds', title: 'Download the credentials file', instructions: ['Save it here as creds.json.'], verify: 'test -s creds.json', hint: 'creds.json is not here yet.' },
  ],
});
function folder(data = steps()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'method-walk-'));
  fs.writeFileSync(path.join(dir, 'shop.steps.json'), JSON.stringify(data));
  return dir;
}
const run = (dir, input, args = []) => spawnSync('bash', [path.join(dir, 'shop.sh'), ...args], { input, encoding: 'utf8' });
const everything = (dir) => fs.readdirSync(dir).filter((f) => f !== '.env.local').map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');

test('a valid steps file passes validation and generates a script that bash accepts', () => {
  assert.deepEqual(validateSteps(steps()), []);
  const dir = folder();
  const r = makeWalkthrough(path.join(dir, 'shop.steps.json'));
  assert.deepEqual(r.errors, []);
  assert.equal(r.out, path.join(dir, 'shop.sh'));
  assert.equal(spawnSync('bash', ['-n', r.out]).status, 0);
  assert.deepEqual(r.secretFiles, ['.env.local']);
});

test('validation catches the flaws that make a walkthrough unsafe or unusable', () => {
  const bad = steps();
  bad.steps[0].secret.save_to = '../.env';
  bad.steps[0].verify = 'echo $SHOP_API_KEY | grep -q .';
  bad.steps[0].url = 'http://dashboard.example.org';
  bad.steps[1].id = 'api-key';
  bad.steps[1].instructions = [];
  bad.steps[2].id = 'Bad Id';
  bad.steps[2].instructions = ['Use the token ' + 'sk-' + 'A1b2C3d4E5f6G7h8I9j0K1l2' + ' when asked.'];
  const errors = validateSteps(bad).join('\n');
  for (const re of [/save_to/, /would print the secret/, /https:\/\//, /used twice/, /instructions/, /lowercase/, /real key or token/]) assert.match(errors, re);
  assert.match(validateSteps({ title: 'x', steps: [{ id: 'a', title: 't', instructions: ['i'], secret: { name: 'K', save_to: '/etc/passwd' } }] }).join(), /save_to/);
  assert.match(validateSteps({ title: 'x', steps: [] }).join(), /at least one/);
});

test('the script is only ever written inside the steps file folder', () => {
  const dir = folder();
  const file = path.join(dir, 'shop.steps.json');
  assert.match(makeWalkthrough(file, { out: '../escape.sh' }).errors.join(), /inside/);
  assert.match(makeWalkthrough(file, { out: path.join(os.tmpdir(), 'escape.sh') }).errors.join(), /inside/);
  assert.match(makeWalkthrough(file, { out: 'shop.steps.json' }).errors.join(), /\.sh/);
  assert.deepEqual(fs.readdirSync(dir), ['shop.steps.json']);
  assert.deepEqual(makeWalkthrough(file, { lint: true }).errors, []);
  assert.deepEqual(fs.readdirSync(dir), ['shop.steps.json']);
});

test('text with quotes and shell characters is printed, not run', () => {
  const data = steps();
  data.steps[1].instructions = ["Don't run $(touch pwned) or `touch pwned2`; it's \"text\"."];
  data.title = "Sam's $HOME setup";
  const dir = folder(data);
  makeWalkthrough(path.join(dir, 'shop.steps.json'));
  const out = run(dir, `${SECRET}\n\nq\n`);
  assert.match(out.stdout, /Don't run \$\(touch pwned\) or `touch pwned2`; it's "text"\./);
  assert.match(out.stdout, /Sam's \$HOME setup/);
  assert.ok(!fs.existsSync(path.join(dir, 'pwned')) && !fs.existsSync(path.join(dir, 'pwned2')));
});

test('a run can stop and resume; checks gate each step; the secret is never shown or stored outside its file', () => {
  const dir = folder();
  makeWalkthrough(path.join(dir, 'shop.steps.json'));

  const first = run(dir, `short\n${SECRET}\nq\n`);
  assert.equal(first.status, 0);
  assert.match(first.stdout, /check did not pass yet\. Keys are at least 12 characters\./);
  assert.match(first.stdout, /Step 1 is done/);
  assert.match(first.stdout, /Stopped\. Run this again/);
  assert.equal(fs.readFileSync(path.join(dir, 'shop.state'), 'utf8'), 'api-key\n');
  assert.equal(fs.readFileSync(path.join(dir, '.env.local'), 'utf8'), `SHOP_API_KEY=${SECRET}\n`);
  assert.equal(fs.statSync(path.join(dir, '.env.local')).mode & 0o777, 0o600);

  const status = run(dir, '', ['--status']);
  assert.equal(status.status, 3);
  assert.match(status.stdout, /done {3}1\. Create an API key/);
  assert.match(status.stdout, /to do {2}2\. Add the DNS record/);

  const second = run(dir, '\n\ns\n');
  assert.doesNotMatch(second.stdout, /Step 1 of 3/);
  assert.match(second.stdout, /Step 2 is done/);
  assert.match(second.stdout, /creds\.json is not here yet/);
  assert.match(second.stdout, /Skipped for now/);

  fs.writeFileSync(path.join(dir, 'creds.json'), '{}');
  const third = run(dir, '');
  assert.equal(third.status, 0);
  assert.match(third.stdout, /already in place/);
  assert.match(third.stdout, /All 3 steps are done/);
  assert.equal(run(dir, '', ['--check']).status, 0);

  const outputs = [first, status, second, third].map((r) => r.stdout + r.stderr).join('\n');
  assert.ok(!outputs.includes(SECRET), 'secret appeared in output');
  assert.ok(!everything(dir).includes(SECRET), 'secret appeared outside .env.local');
});

test('a finished step whose check stops passing is asked again; --redo and --reset work', () => {
  const dir = folder();
  makeWalkthrough(path.join(dir, 'shop.steps.json'));
  fs.writeFileSync(path.join(dir, 'creds.json'), '{}');
  run(dir, `${SECRET}\n\n`);
  assert.equal(run(dir, '', ['--check']).status, 0);
  fs.rmSync(path.join(dir, 'creds.json'));
  const check = run(dir, '', ['--check']);
  assert.equal(check.status, 3);
  assert.match(check.stdout, /no longer passes/);
  run(dir, '', ['--redo', 'dns']);
  assert.doesNotMatch(fs.readFileSync(path.join(dir, 'shop.state'), 'utf8'), /dns/);
  run(dir, '', ['--reset']);
  assert.ok(!fs.existsSync(path.join(dir, 'shop.state')));
  assert.ok(fs.existsSync(path.join(dir, '.env.local')));
});

test('replacing a saved secret keeps other lines in the file', () => {
  const dir = folder();
  fs.writeFileSync(path.join(dir, '.env.local'), 'OTHER=keep\nSHOP_API_KEY=tooshort\n');
  makeWalkthrough(path.join(dir, 'shop.steps.json'));
  run(dir, `${SECRET}\nq\n`);
  assert.equal(fs.readFileSync(path.join(dir, '.env.local'), 'utf8'), `OTHER=keep\nSHOP_API_KEY=${SECRET}\n`);
});

test('CLI: exit codes and the keep-out-of-git reminder', () => {
  const dir = folder();
  const ok = spawnSync('node', [script, path.join(dir, 'shop.steps.json')], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /Keep out of git: shop\.state, \.env\.local/);
  fs.writeFileSync(path.join(dir, 'bad.json'), '{"title":"x","steps":[]}');
  assert.equal(spawnSync('node', [script, path.join(dir, 'bad.json')]).status, 1);
  assert.equal(spawnSync('node', [script]).status, 2);
});

test('a secret that is only exported in the shell does not count as saved', () => {
  const dir = folder();
  makeWalkthrough(path.join(dir, 'shop.steps.json'));
  const env = { ...process.env, SHOP_API_KEY: SECRET };
  const r = spawnSync('bash', [path.join(dir, 'shop.sh'), '--check'], { input: '', encoding: 'utf8', env });
  assert.equal(r.status, 3);
  assert.match(r.stdout, /to do {2}1\. Create an API key/);
  assert.ok(!fs.existsSync(path.join(dir, 'shop.state')) || !/api-key/.test(fs.readFileSync(path.join(dir, 'shop.state'), 'utf8')));
});

test('--redo asks for a step again even when its check still passes', () => {
  const dir = folder();
  makeWalkthrough(path.join(dir, 'shop.steps.json'));
  fs.writeFileSync(path.join(dir, 'creds.json'), '{}');
  run(dir, `${SECRET}\n\n`);
  const next = 'replacement-' + 'value-000077';
  const r = run(dir, `${next}\n`, ['--redo', 'api-key']);
  assert.match(r.stdout, /Step 1 of 3/);
  assert.equal(fs.readFileSync(path.join(dir, '.env.local'), 'utf8'), `SHOP_API_KEY=${next}\n`);
  assert.ok(!(r.stdout + r.stderr).includes(next));
});

test('the script is not written through a link', () => {
  const dir = folder();
  const target = path.join(dir, 'elsewhere');
  fs.writeFileSync(target, 'untouched');
  fs.symlinkSync(target, path.join(dir, 'shop.sh'));
  const r = makeWalkthrough(path.join(dir, 'shop.steps.json'));
  assert.match(r.errors.join(' '), /link/);
  assert.equal(fs.readFileSync(target, 'utf8'), 'untouched');

  const dir2 = folder();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'method-outside-'));
  fs.symlinkSync(outside, path.join(dir2, 'sub'));
  const r2 = makeWalkthrough(path.join(dir2, 'shop.steps.json'), { out: 'sub/shop.sh' });
  assert.match(r2.errors.join(' '), /linked folder/);
  assert.deepEqual(fs.readdirSync(outside), []);
});

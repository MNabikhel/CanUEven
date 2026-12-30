// A second Mac is asked for only when the first one never came. What GitHub's list says here was copied from runs of December 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neverCame, whyNot } from './mac-never-came.mjs';

const NAME = 'macOS, Node.js 22.24.0 (what the start files fetch), part 1/2', step = (name, conclusion) => ({ name, status: 'completed', conclusion });
const mac = (more = {}) => ({ name: NAME, status: 'completed', conclusion: 'cancelled', runner_id: 0, runner_name: '', steps: [], ...more });
const others = [mac({ name: 'macOS, Node.js newest long-term version, part 2/2', runner_id: 1000031281, conclusion: 'success', steps: [step('Set up job', 'success')] }),
  { ...mac(), name: 'Windows, Node.js 22.24.0 (what the start files fetch), part 1/2' }, mac({ name: `${NAME}, second try`, status: 'queued', conclusion: null })];
const BEGAN = { runner_id: 1000031317, runner_name: 'GitHub Actions 1000031317', steps: [step('Set up job', 'success'), step('Get the code', 'success'), step('Run the checks (npm test)', 'cancelled')] };

test('only a Mac without a machine and without a step never came: one that hung, was stopped, failed or passed did', () => {
  assert.equal(whyNot([...others, mac()], '1/2'), '');
  assert.equal(whyNot([...others, mac({ runner_id: null })], '1/2'), '');
  assert.match(whyNot([...others, mac(BEGAN)], '1/2'), /it had a machine: it began, and was stopped/);
  assert.match(whyNot([...others, mac({ steps: BEGAN.steps })], '1/2'), /it has steps/);
  for (const what of [{ runner_id: undefined }, { runner_id: BEGAN.runner_id }, { steps: undefined }, { conclusion: 'failure' }, { conclusion: 'success' }, { conclusion: 'timed_out' }, { conclusion: 'skipped' }, { status: 'queued', conclusion: null }]) assert.notEqual(whyNot([...others, mac(what)], '1/2'), '', JSON.stringify(what));
  assert.match(whyNot(others, '1/2'), /0 Macs/); assert.match(whyNot([mac(), mac()], '1/2'), /2 Macs/);
  assert.match(whyNot([...others, mac()], '2/2'), /it ended as "success"/, 'the other Mac');
});

const env = { GITHUB_API_URL: 'https://api.example.test', GITHUB_REPOSITORY: 'someone/something', GITHUB_RUN_ID: '7', GITHUB_RUN_ATTEMPT: '2', MAC_PART: '1/2' };
/** Asks with these answers, one after another. */
async function asked(answers, more = {}) {
  const at = [], said = [], left = [...answers];
  const get = async (url, init) => { at.push([url, init.method, Object.keys(init.headers)]); const a = left.length > 1 ? left.shift() : left[0]; if (a instanceof Error) throw a; return typeof a === 'number' ? { ok: false, status: a } : { ok: true, json: async () => ({ total_count: a.length, jobs: a, ...more }) }; };
  return { yes: await neverCame({ env, get, pause: 1, say: (s) => said.push(s) }), at, said: said.join('\n') };
}

test('the list is read without a sign-in, asked for again when it is late, and without it the answer is no', async () => {
  const good = await asked([[...others, mac()]]);
  assert.equal(good.yes, true); assert.deepEqual(good.at, [['https://api.example.test/repos/someone/something/actions/runs/7/attempts/2/jobs?per_page=100', undefined, ['Accept']]]);
  assert.equal((await asked([500, new Error('reset'), [...others, mac({ status: 'in_progress', conclusion: null })], [...others, mac()]])).yes, true);
  const began = await asked([[...others, mac(BEGAN)], [...others, mac()]]);
  assert.equal(began.yes, false); assert.equal(began.at.length, 1); assert.match(began.said, /No second Mac for part 1\/2: it had a machine/);
  for (const never of [[403], [new Error('no way there')], [[...others, mac({ status: 'queued', conclusion: null })]]]) { const got = await asked(never); assert.equal(got.yes, false); assert.equal(got.at.length, 5); }
  assert.equal((await asked([[...others, mac()]], { total_count: 101 })).yes, false, 'a part of the list'); assert.equal((await asked([[mac()]], { jobs: undefined })).yes, false);
  assert.equal(await neverCame({ env: {}, get: assert.fail, say() {} }), false, 'not on GitHub');
});

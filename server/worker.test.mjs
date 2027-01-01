import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import worker from './worker.mjs';
import { sources } from './activity.mjs';

let platform;
before(async () => {
  platform = await getPlatformProxy({ persist: false, remoteBindings: false });
  const sql = readFileSync(new URL('../migrations/0001_portfolio.sql', import.meta.url), 'utf8');
  // D1 exec expects one statement per line. Keep the trigger bodies together.
  const statements = sql.replace(/^--.*$/gm, '').trim().split(/;\s*(?=CREATE|INSERT)/);
  for (const statement of statements) await platform.env.DB.prepare(statement.trim()).run();
});
after(async () => platform?.dispose());

function call(path, method = 'GET', headers = {}, data) {
  return worker.fetch(new Request('https://portfolio.example/api/' + path, {
    method, headers, body: JSON.stringify(data),
  }), platform.env);
}

test('D1 wall isolates browser ownership and skips unchanged snapshots', async () => {
  const wall = (cookie = '', method = 'GET', data, path = '', headers = {}) =>
    call('marks' + path, method, { cookie, 'X-Mark-Wall': '1', 'Content-Type': 'application/json', ...headers }, data);
  const first = await wall();
  const token = first.headers.get('set-cookie');
  assert.match(token, /^__Host-wall_visitor=.*HttpOnly; SameSite=Strict;.*Secure/);
  const a = token.split(';')[0];
  const b = (await wall()).headers.get('set-cookie').split(';')[0];
  const poll = (cookie, previous) => wall(cookie, 'GET', undefined, '', {
    'X-Wall-Version': previous.headers.get('X-Wall-Version'),
  });
  assert.equal((await poll(a, first)).status, 204);
  assert.equal((await call('marks')).status, 403);
  const dot = { x: 0, y: 1, color: '#beef00' };
  assert.equal((await wall('', 'POST', dot)).status, 401);
  assert.equal((await wall(a, 'POST', dot, '', { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await wall(a, 'POST', { ...dot, x: -1 })).status, 400);
  assert.equal((await wall(a, 'POST', 'x'.repeat(1025))).status, 413);
  const copies = await Promise.all(Array.from({length: 5}, () => wall(a, 'POST', dot)));
  for (const response of copies) assert.equal((await response.json()).count, 1);
  const changed = await poll(a, first);
  const mine = (await changed.json()).marks[0];
  assert.deepEqual(mine, { ...dot, id: mine.id, mine: 1 });
  assert.equal((await poll(a, changed)).status, 204);
  assert.equal((await (await poll(b, changed)).json()).marks[0].mine, 0);
  assert.equal((await (await wall(b, 'DELETE', undefined, '/' + mine.id)).json()).count, 1);
  await wall(b, 'POST', { ...dot, x: 0.5 });
  const pair = await poll(a, changed);
  assert.deepEqual((await pair.json()).marks.map(m => m.mine), [1, 0]);
  await wall(a, 'DELETE', undefined, '/' + mine.id);
  await wall(a, 'POST', dot);
  assert.equal((await poll(b, pair)).status, 200);
  assert.equal((await (await wall(a, 'DELETE', undefined, '/' + mine.id)).json()).count, 2);
});

test('D1 profile snapshots refresh independently, retaining good data on failure', async t => {
  let count = 0;
  t.mock.method(sources, 'github', async () => ({ totalContributions: ++count }));
  t.mock.method(sources, 'leetcode', async () => ({ ranking: 123 }));
  const read = async name => (await call('profiles/' + name)).json();
  assert.equal((await read('github')).totalContributions, 1);
  assert.equal((await read('github')).totalContributions, 1);
  await worker.scheduled({}, platform.env);
  const old = await read('leetcode');
  assert.equal(old.ranking, 123);
  t.mock.method(console, 'warn', () => {});
  sources.leetcode.mock.mockImplementation(async () => { throw Error('offline'); });
  await worker.scheduled({}, platform.env);
  assert.deepEqual(await read('leetcode'), old);
  assert.equal((await read('github')).totalContributions, 3);
  assert.equal((await call('profiles/unknown')).status, 404);
});

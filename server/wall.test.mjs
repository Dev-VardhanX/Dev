import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWall } from './wall.mjs';

test('shared wall enforces one mark per cookie and independent undo', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'mark-wall-'));

  let endpoint;
  let stop;
  async function start() {
    const wall = createWall(directory);
    const server = wall.api.listen(0, '127.0.0.1');
    await once(server, 'listening');
    endpoint = 'http://127.0.0.1:' + server.address().port + '/';
    stop = async () => {
      await new Promise(resolve => server.close(resolve));
      wall.close();
    };
  }
  await start();
  t.after(async () => {
    await stop();
    rmSync(directory, { recursive: true, force: true });
  });

  const request = (cookie = '', method = 'GET', body, path = '', headers = {}) =>
    fetch(endpoint + path, {
      method, body: JSON.stringify(body),
      headers: { cookie, 'Content-Type': 'application/json', 'X-Mark-Wall': '1', ...headers },
    });
  async function visitor() {
    const first = await request();
    const cookie = first.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    return cookie.split(';')[0];
  }
  const a = await visitor();
  const b = await visitor();
  assert.notEqual(a,b);
  async function snapshot(...args) {
    const response = await request(...args);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.count, data.marks.length);
    assert.ok(data.marks.every(m => !('owner' in m)));
    return data;
  }
  const red = { x: 0, y: 1, color: '#ff0012' };
  const blue = { x: .7, y: .2, color: '#0044ff' };
  assert.equal((await snapshot(a)).count, 0);
  assert.equal((await request('', 'POST', red)).status, 401);
  assert.equal((await request(a, 'POST', red, '', {'Sec-Fetch-Site':'cross-site'})).status, 403);
  for (const invalid of [{x:-1}, {y:1.1}, {x:null}, {color:'red'}, {owner:'other'}]) {
    assert.equal((await request(a, 'POST', {...red, ...invalid})).status, 400);
  }
  const copies = await Promise.all(Array.from({length: 10}, () => snapshot(a, 'POST', red)));
  assert.ok(copies.every(data => data.count === 1));
  const original = copies[0].marks[0];
  assert.deepEqual((await snapshot(a, 'POST', blue)).marks[0], original);
  assert.equal((await snapshot(b, 'DELETE', undefined, original.id)).count, 1);
  await snapshot(b, 'POST', blue);
  const first = await snapshot(a);
  const second = await snapshot(b);
  assert.equal(first.count, 2);
  assert.deepEqual(first.marks.map(m => m.mine), [1,0]);
  assert.deepEqual(second.marks.map(m => m.mine), [0,1]);
  const publicDots = data => data.marks.map(({mine, ...dot}) => dot);
  assert.deepEqual(publicDots(first), publicDots(second));
  await stop();
  await start();
  assert.deepEqual(await snapshot(a), first);
  assert.equal((await snapshot(a, 'DELETE', undefined, second.marks[1].id)).count, 2);
  assert.equal((await snapshot(a, 'DELETE', undefined, original.id)).count, 1);
  const replacement = await snapshot(a, 'POST', red);
  assert.equal(replacement.count, 2);
  assert.deepEqual(await snapshot(a, 'DELETE', undefined, original.id), replacement);
  await Promise.all([snapshot(a,'DELETE',undefined,replacement.marks[1].id),
    snapshot(b,'DELETE',undefined,second.marks[1].id)]);
  assert.equal((await snapshot(b)).count, 0);
});

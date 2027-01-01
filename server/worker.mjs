import { profileKey, sources } from './activity.mjs';
import { validMark } from './mark.mjs';

const error = (status, message) => Response.json({ error: message }, {
  status, headers: { 'Cache-Control': 'no-store' },
});

const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

async function wall(request, db, id) {
  const site = request.headers.get('Sec-Fetch-Site');
  if (request.headers.get('X-Mark-Wall') !== '1' || (site && site !== 'same-origin')) {
    return error(403, 'Forbidden');
  }
  const { method } = request;
  if (id ? method !== 'DELETE' : !['GET', 'POST'].includes(method)) return error(405, 'Invalid method');
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(request.url).hostname);
  const key = local ? 'wall_visitor' : '__Host-wall_visitor';
  let token = (request.headers.get('Cookie') || '').split(';').map(s => s.trim())
    .find(s => s.startsWith(key + '='))?.slice(key.length + 1);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) {
    if (method !== 'GET') return error(401, 'Cookies required');
    token = hex(crypto.getRandomValues(new Uint8Array(32)));
    headers.set('Set-Cookie', key + '=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000' +
      (local ? '' : '; Secure'));
  }
  const owner = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))));
  const statements = [];
  if (method === 'POST') {
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return error(400, 'Expected JSON');
    if (Number(request.headers.get('Content-Length')) > 1024) return error(413, 'Too large');
    const bytes = new Uint8Array(1024);
    let size = 0;
    for await (const chunk of request.body ?? []) {
      if (size + chunk.length > bytes.length) return error(413, 'Too large');
      bytes.set(chunk, size);
      size += chunk.length;
    }
    const body = new TextDecoder().decode(bytes.subarray(0, size));
    let mark;
    try { mark = JSON.parse(body); } catch { return error(400, 'Invalid JSON'); }
    if (!validMark(mark)) return error(400, 'Invalid mark');
    statements.push(db.prepare('INSERT INTO marks(owner,x,y,color) VALUES(?,?,?,?) ON CONFLICT(owner) DO NOTHING')
      .bind(owner, mark.x, mark.y, mark.color.toLowerCase()));
  } else if (method === 'DELETE') {
    if (!Number.isSafeInteger(Number(id)) || Number(id) < 1) return error(400, 'Invalid mark ID');
    statements.push(db.prepare('DELETE FROM marks WHERE owner = ? AND id = ?').bind(owner, Number(id)));
  }

  // Include the visitor's mark ID so a cookie change also invalidates the local view.
  const version = db.prepare(`SELECT revision, COALESCE((SELECT id FROM marks WHERE owner = ?), 0) AS mine
    FROM wall_state WHERE id = 1`).bind(owner);
  const tag = row => row.revision + '-' + row.mine;
  const known = request.headers.get('X-Wall-Version');
  if (method === 'GET' && known && known === tag(await version.first())) {
    return new Response(null, { status: 204, headers });
  }
  // D1 batches run transactionally. Revision, ownership and count describe the same instant.
  const results = await db.batch([...statements, version,
    db.prepare('SELECT id, x, y, color, owner = ? AS mine FROM marks ORDER BY id').bind(owner)]);
  const marks = results.at(-1).results;
  headers.set('X-Wall-Version', tag(results.at(-2).results[0]));
  return Response.json({ marks, count: marks.length }, { headers });
}

async function refreshProfile(db, name) {
  const data = await sources[name]();
  const snapshot = JSON.stringify({ ...data, updatedAt: Date.now() });
  await db.prepare('INSERT OR REPLACE INTO profiles(name, snapshot) VALUES (?, ?)')
    .bind(profileKey(name), snapshot).run();
  return snapshot;
}

async function profile(db, name) {
  const saved = await db.prepare('SELECT snapshot FROM profiles WHERE name = ?').bind(profileKey(name)).first('snapshot');
  // First request on an empty database needn't wait for the first cron tick.
  const body = saved ?? await refreshProfile(db, name);
  return new Response(body, { headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60',
  } });
}

export default {
  async fetch(request, { DB }) {
    const path = new URL(request.url).pathname;
    try {
      const marks = path.match(/^\/api\/marks(?:\/(\d+))?$/);
      if (marks) return await wall(request, DB, marks[1]);
      const stats = path.match(/^\/api\/profiles\/(github|leetcode)$/);
      if (stats && request.method === 'GET') return await profile(DB, stats[1]);
      return error(404, 'Not found');
    } catch (err) {
      console.error('Portfolio API failed', err.message);
      return error(503, 'Service unavailable');
    }
  },

  async scheduled(_event, { DB }) {
    await Promise.all(Object.keys(sources).map(async name => {
      try { await refreshProfile(DB, name); }
      catch (err) { console.warn('Keeping last snapshot for', name, err.message); }
    }));
  },
};

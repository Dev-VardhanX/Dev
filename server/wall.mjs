import express from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function validMark(body) {
  const fraction = value => Number.isFinite(value) && value >= 0 && value <= 1;
  return body && Object.keys(body).length === 3 && fraction(body.x) && fraction(body.y)
    && typeof body.color === 'string' && /^#[0-9a-f]{6}$/i.test(body.color);
}

export function createWall(directory = process.env.WALL_DATA_DIR || '.wall-data') {
  mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(join(directory, 'marks.sqlite'));
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS marks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner TEXT UNIQUE NOT NULL,
      x REAL NOT NULL CHECK(x BETWEEN 0 AND 1),
      y REAL NOT NULL CHECK(y BETWEEN 0 AND 1),
      color TEXT NOT NULL
    ) STRICT;
  `);
  const read = db.prepare('SELECT id, x, y, color, owner = ? AS mine FROM marks ORDER BY id');
  const insert = db.prepare('INSERT INTO marks(owner,x,y,color) VALUES(?,?,?,?) ON CONFLICT(owner) DO NOTHING');
  const remove = db.prepare('DELETE FROM marks WHERE owner = ? AND id = ?');
  const api = express();
  api.disable('x-powered-by');

  api.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    const site = req.get('Sec-Fetch-Site');
    if (req.get('X-Mark-Wall') !== '1' || (site && site !== 'same-origin')) {
      return res.sendStatus(403);
    }
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname);
    const key = local ? 'wall_visitor' : '__Host-wall_visitor';
    const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(key + '='));
    let token = cookie?.slice(key.length + 1);
    if (!token || !/^[0-9a-f]{64}$/.test(token)) {
      if (req.method !== 'GET') return res.status(401).json({ error: 'Cookies required' });
      token = randomBytes(32).toString('hex');
      res.cookie(key, token, {
        path: '/', httpOnly: true, sameSite: 'strict', secure: !local, maxAge: 365 * 86400000,
      });
    }
    res.locals.owner = createHash('sha256').update(token).digest('hex');
    next();
  });

  // One SELECT supplies the visible dots, ownership and count from the same snapshot.
  function snapshot(res) {
    const marks = read.all(res.locals.owner);
    res.json({ marks, count: marks.length });
  }

  api.get('/', (_req, res) => snapshot(res));
  api.post('/', express.json({ limit: '1kb' }), (req, res) => {
    if (!validMark(req.body)) return res.sendStatus(400);
    const { x, y, color } = req.body;
    insert.run(res.locals.owner, x, y, color.toLowerCase());
    snapshot(res);
  });
  api.delete('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.sendStatus(400);
    // A delayed retry of an old undo must leave a replacement dot intact.
    remove.run(res.locals.owner, id);
    snapshot(res);
  });
  api.use((error, _req, res, _next) => {
    if (error.status === 400 || error.status === 413) return res.sendStatus(error.status);
    console.error('Mark wall unavailable', error.code);
    res.sendStatus(503);
  });
  return { api, close: () => db.close() };
}

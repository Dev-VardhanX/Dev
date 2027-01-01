import express from 'express';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { profileKey, sources as defaultSources } from './activity.mjs';
export { parseCalendar, parseLeetCode } from './activity.mjs';

const interval = 15 * 60_000;

export function createProfiles(directory = process.env.WALL_DATA_DIR || '.wall-data',
  sources = defaultSources) {
  mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(join(directory, 'profiles.sqlite'));
  db.exec('CREATE TABLE IF NOT EXISTS profiles (name TEXT PRIMARY KEY, snapshot TEXT NOT NULL)');
  const read = db.prepare('SELECT snapshot FROM profiles WHERE name = ?');
  const save = db.prepare('INSERT OR REPLACE INTO profiles VALUES (?, ?)');
  const api = express();
  api.disable('x-powered-by');
  const timers = [];
  let closed = false;
  for (const [name, load] of Object.entries(sources)) {
    const key = profileKey(name);
    const saved = read.get(key);
    let snapshot = saved && JSON.parse(saved.snapshot);
    async function refresh() {
      try {
        const result = await load();
        if (closed) return;
        snapshot = { ...result, updatedAt: Date.now() };
        save.run(key, JSON.stringify(snapshot));
      } catch (error) {
        console.warn('Profile refresh failed for', name, error.message);
      }
    }
    const initial = refresh();
    timers.push(setInterval(refresh, interval).unref());
    api.get('/' + name, async (_req, res) => {
      if (!snapshot) await initial;
      res.set('Cache-Control', 'no-store');
      if (!snapshot) return res.status(503).json({ error: 'Profile unavailable' });
      res.json(snapshot);
    });
  }
  return { api, close() {
    closed = true;
    timers.forEach(clearInterval);
    db.close();
  } };
}

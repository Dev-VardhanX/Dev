import express from 'express';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { github, leetcode, leetcodeUrl } from '../src/data/profiles.ts';

const interval = 15 * 60_000;

async function request(url, options) {
  const response = await fetch(url, { signal: AbortSignal.timeout(9000), ...options });
  if (!response.ok) throw new Error(`${new URL(url).hostname} returned ${response.status}`);
  return response;
}

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Missing or invalid profile count');
  return value;
}

// GitHub's public calendar puts the intensity on the cell and the exact count
// in a separate tooltip. Join by id, since the HTML is ordered by weekday.
export function parseCalendar(html) {
  const counts = new Map();
  for (const [, id, value] of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on /gi)) {
    counts.set(id, value === 'No' ? 0 : Number(value.replaceAll(',', '')));
  }
  const days = [];
  for (const [tag, dateIso] of html.matchAll(/<td\b[^>]*data-date="(\d{4}-\d\d-\d\d)"[^>]*>/g)) {
    const id = tag.match(/\bid="([^"]+)"/)?.[1];
    const level = count(Number(tag.match(/data-level="([0-4])"/)?.[1]));
    days.push({ dateIso, level, count: count(counts.get(id)) });
  }
  days.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  if (days.length < 365 || days.length > 372 || days.some((day, i) =>
    i && Date.parse(day.dateIso) - Date.parse(days[i-1].dateIso) !== 86400000
  )) throw new Error('Incomplete contribution calendar');
  const totalContributions = days.reduce((sum, day) => sum + day.count, 0);
  return { days, totalContributions };
}

async function loadGitHub() {
  const response = await request('https://github.com/users/' + github + '/contributions');
  return parseCalendar(await response.text());
}

export function parseLeetCode({ data }) {
  const { profile, userCalendar, languageProblemCount, submitStatsGlobal: stats } = data.matchedUser;
  const lookup = (list, difficulty) => list.find(row => row.difficulty === difficulty);
  const accepted = count(lookup(stats.acSubmissionNum, 'All').submissions);
  const attempts = count(lookup(stats.totalSubmissionNum, 'All').submissions);
  const difficulties = ['Easy', 'Medium', 'Hard'].map(label => ({
    solved: count(lookup(stats.acSubmissionNum, label).count),
    total: count(lookup(data.allQuestionsCount, label).count),
  }));
  if (difficulties.reduce((n, d) => n + d.solved, 0) !== count(lookup(stats.acSubmissionNum, 'All').count))
    throw new Error('Incomplete LeetCode breakdown');
  return {
    difficulties, ranking: count(profile.ranking), streakDays: count(userCalendar.streak),
    // A problem can be solved in several languages. Keep these counts independent.
    languages: languageProblemCount.map(({ languageName, problemsSolved }) => ({
      name: languageName === 'Python3' ? 'Python 3' : languageName,
      solved: count(problemsSolved),
    })).sort((a, b) => b.solved - a.solved),
    acceptance: attempts ? (100 * accepted / attempts).toFixed(1) + '%' : '—',
  };
}

async function loadLeetCode() {
  const query = `query Profile($username: String!) {
    allQuestionsCount { difficulty count }
    matchedUser(username: $username) {
      profile { ranking }
      userCalendar { streak }
      languageProblemCount { languageName problemsSolved }
      submitStatsGlobal {
        acSubmissionNum { difficulty count submissions }
        totalSubmissionNum { difficulty submissions }
      }
    }
  }`;
  const response = await request('https://leetcode.com/graphql/', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Referer: leetcodeUrl },
    body: JSON.stringify({ query, variables: { username: leetcode } }),
  });
  return parseLeetCode(await response.json());
}

export function createProfiles(directory = process.env.WALL_DATA_DIR || '.wall-data',
  sources = { github: loadGitHub, leetcode: loadLeetCode }) {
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
    const key = name + ':' + (name === 'github' ? github : leetcode);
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

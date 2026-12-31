import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createProfiles, parseCalendar, parseLeetCode } from './profiles.mjs';

test('calendar matches tooltips by id and returns days in date order', () => {
  const html = Array.from({ length: 365 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10);
    const text = ['1 contribution', '12 contributions', 'No contributions', '2 contributions'][i] ?? 'No contributions';
    return `<td id="d${i}" data-level="1" data-date="${date}"></td><tool-tip for="d${i}">${text} on date</tool-tip>`;
  }).reverse().join('');
  const calendar = parseCalendar(html);
  assert.equal(calendar.totalContributions, 15);
  assert.equal(calendar.days[1].count, 12);
  assert.throws(() => parseCalendar(html.replace('12 contributions', 'unknown')));
  assert.throws(() => parseCalendar(''));
});

test('solved counts are unique questions while acceptance uses submissions', () => {
  const data = {
    allQuestionsCount: ['Hard', 'Easy', 'Medium'].map(difficulty => ({ difficulty, count: 100 })),
    matchedUser: {
      profile: { ranking: 40 }, userCalendar: { streak: 7 },
      languageProblemCount: [
        { languageName: 'C', problemsSolved: 1 },
        { languageName: 'Java', problemsSolved: 3 },
        { languageName: 'Python3', problemsSolved: 2 },
      ],
      submitStatsGlobal: {
        acSubmissionNum: [
          { difficulty: 'All', count: 3, submissions: 6 },
          { difficulty: 'Hard', count: 0 }, { difficulty: 'Easy', count: 2 }, { difficulty: 'Medium', count: 1 },
        ],
        totalSubmissionNum: [{ difficulty: 'All', submissions: 8 }],
      },
    },
  };
  const result = parseLeetCode({ data });
  assert.deepEqual(result.difficulties.map(d => d.solved), [2, 1, 0]);
  assert.equal(result.acceptance, '75.0%');
  assert.deepEqual(result.languages, [
    { name: 'Java', solved: 3 }, { name: 'Python 3', solved: 2 }, { name: 'C', solved: 1 },
  ]);
  data.matchedUser.submitStatsGlobal.acSubmissionNum[0].count++;
  assert.throws(() => parseLeetCode({ data }));
});

test('scheduled refresh is independent of visits and cached data survives an outage and restart', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  t.mock.method(console, 'warn', () => {});
  const directory = mkdtempSync(join(tmpdir(), 'activity-'));
  let calls = 0;
  const offline = async () => { throw new Error('offline'); };
  async function start(github) {
    const profiles = createProfiles(directory, { github, leetcode: offline });
    const server = profiles.api.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return {
      get: name => fetch('http://127.0.0.1:' + server.address().port + '/' + name),
      close: async () => {
        await new Promise(resolve => server.close(resolve));
        profiles.close();
      },
    };
  }
  let app = await start(async () => ({ totalContributions: ++calls }));
  t.after(async () => {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const read = async () => (await app.get('github')).json();
  assert.equal((await app.get('leetcode')).status, 503);
  assert.equal((await read()).totalContributions, 1);
  assert.equal((await read()).totalContributions, 1);
  t.mock.timers.tick(15 * 60_000);
  assert.equal(calls, 2);
  const latest = await read();
  assert.equal(latest.totalContributions, 2);
  await app.close();
  app = await start(offline);
  assert.deepEqual(await read(), latest);
});

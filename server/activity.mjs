import { github, leetcode, leetcodeUrl } from '../src/data/profiles.ts';

async function request(url, options) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(9000), ...options,
    headers: { 'User-Agent': 'Dev-Vardhan-Portfolio/1.0', ...options?.headers },
  });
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
  days.sort((a, b) => a.dateIso < b.dateIso ? -1 : a.dateIso > b.dateIso ? 1 : 0);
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

export const sources = { github: loadGitHub, leetcode: loadLeetCode };
export const profileKey = name => name + ':' + (name === 'github' ? github : leetcode);

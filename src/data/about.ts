export interface EducationEntry {
  degree: string;
  school: string;
  period: string;
  detail: string;
  accent: string;
}

export interface AboutProfile {
  isSample: true;
  name: string;
  initials: string;
  handle: string;
  role: string;
  location: string;
  bio: string;
  tags: string[];
  education: EducationEntry[];
}

export interface DifficultyStat {
  id: 'easy' | 'medium' | 'hard';
  label: string;
  solved: number;
  total: number;
  color: string;
  lip: string;
  tint: string;
}

export interface LeetCodeStats {
  username: string;
  profileUrl: string;
  ranking: string;
  streakDays: number;
  acceptance: string;
  totalPool: number;
  difficulties: DifficultyStat[];
}

export interface ContributionDay {
  dateIso: string;
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface MonthMarker {
  weekIndex: number;
  label: string;
}

export interface GitHubActivity {
  username: string;
  profileUrl: string;
  totalContributions: number;
  longestStreak: number;
  currentStreak: number;
  repos: number;
  stars: number;
  weeks: ContributionDay[][];
  months: MonthMarker[];
}

/**
 * Sample placeholder data for layout & visual review.
 * Swap these values with Dev Vardhan's real bio, education, and live profile stats later.
 */
export const ABOUT_PROFILE: AboutProfile = {
  isSample: true,
  name: 'Dev Vardhan',
  initials: 'DV',
  handle: '@dev-vardhan',
  role: 'Android Developer & CS Student',
  location: 'India',
  bio: 'I love turning curious ideas into playful Android apps with Kotlin and Jetpack Compose, exploring AI/ML on the side, and sneaking tactile motion into every corner of the UI.',
  tags: ['Kotlin & Compose', 'AI / ML', 'Creative UI'],
  education: [
    {
      degree: 'B.Tech in Computer Science & Engineering',
      school: 'Northbridge Institute of Technology',
      period: '2023 – 2027',
      detail: 'CGPA 8.7 / 10 · Sample',
      accent: '#58b4f2',
    },
    {
      degree: 'Senior Secondary (Class XII · PCM)',
      school: 'Sunrise Public School',
      period: '2021 – 2023',
      detail: '93.4% Aggregate · Sample',
      accent: '#ff87a8',
    },
  ],
};

export const ABOUT_LEETCODE: LeetCodeStats = {
  username: 'dev_vardhan_sample',
  profileUrl: 'https://leetcode.com/u/your-username/',
  ranking: '#142,880',
  streakDays: 42,
  acceptance: '68.4%',
  totalPool: 3420,
  difficulties: [
    {
      id: 'easy',
      label: 'Easy',
      solved: 162,
      total: 860,
      color: '#46c88a',
      lip: '#2e9e69',
      tint: '#dcf8e9',
    },
    {
      id: 'medium',
      label: 'Medium',
      solved: 149,
      total: 1780,
      color: '#ffbe3d',
      lip: '#d99318',
      tint: '#fff3cd',
    },
    {
      id: 'hard',
      label: 'Hard',
      solved: 37,
      total: 780,
      color: '#ff6f8b',
      lip: '#d94865',
      tint: '#ffe1e8',
    },
  ],
};

// Deterministic PRNG so the sample contribution grid stays consistent across reloads.
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function countToLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 8) return 3;
  return 4;
}

function buildSampleGitHub(): GitHubActivity {
  const rand = mulberry32(20261231);
  const weekCount = 52;
  const end = new Date(Date.UTC(2026, 11, 31));
  // Align final column to include `end` on its weekday row, starting 51 full weeks earlier on Sunday.
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (weekCount - 1) * 7 - start.getUTCDay());

  const weeks: ContributionDay[][] = [];
  const months: MonthMarker[] = [];
  let lastMonth = -1;
  let totalContributions = 0;
  let longestStreak = 0;
  let run = 0;
  const flatCounts: number[] = [];

  for (let w = 0; w < weekCount; w++) {
    const col: ContributionDay[] = [];
    // Seasonal sprint waves make the pattern feel like real project pushes + exam breaks.
    const sprintWave = 0.65 + 0.55 * Math.sin(w * 0.42 + 0.8) + 0.35 * Math.cos(w * 0.19);
    const quietWeek = (w >= 17 && w <= 18) || w === 35;

    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + w * 7 + d);
      if (date > end) break;

      if (d === 0 && date.getUTCMonth() !== lastMonth && (w === 0 || w >= 2)) {
        // Avoid crowded overlapping label on week 0 when the next month starts immediately.
        const nextFirst = new Date(start);
        nextFirst.setUTCDate(start.getUTCDate() + (w + 1) * 7);
        if (w !== 0 || nextFirst.getUTCMonth() === date.getUTCMonth()) {
          months.push({ weekIndex: w, label: MONTH_NAMES[date.getUTCMonth()] });
          lastMonth = date.getUTCMonth();
        }
      }

      const isWeekend = d === 0 || d === 6;
      const activeProb = quietWeek ? 0.25 : Math.min(0.92, (isWeekend ? 0.46 : 0.72) * Math.max(0.45, sprintWave));
      let count = 0;
      if (rand() < activeProb) {
        const intensity = rand();
        if (intensity > 0.90) count = 9 + Math.floor(rand() * 5);
        else if (intensity > 0.68) count = 6 + Math.floor(rand() * 3);
        else if (intensity > 0.38) count = 3 + Math.floor(rand() * 3);
        else count = 1 + Math.floor(rand() * 2);
      }

      totalContributions += count;
      flatCounts.push(count);
      if (count > 0) {
        run++;
        if (run > longestStreak) longestStreak = run;
      } else {
        run = 0;
      }

      const month = MONTH_NAMES[date.getUTCMonth()];
      const weekday = DAY_NAMES[date.getUTCDay()];
      const dayNum = date.getUTCDate();
      col.push({
        dateIso: date.toISOString().slice(0, 10),
        label: `${weekday}, ${month} ${dayNum}`,
        count,
        level: countToLevel(count),
      });
    }
    weeks.push(col);
  }

  let currentStreak = 0;
  for (let i = flatCounts.length - 1; i >= 0; i--) {
    if (flatCounts[i] > 0) currentStreak++;
    else break;
  }

  return {
    username: 'dev-vardhan-sample',
    profileUrl: 'https://github.com/your-username',
    totalContributions,
    longestStreak,
    currentStreak,
    repos: 24,
    stars: 118,
    weeks,
    months,
  };
}

export const ABOUT_GITHUB: GitHubActivity = buildSampleGitHub();

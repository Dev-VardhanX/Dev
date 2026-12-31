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
  updatedAt: number;
  ranking: number;
  streakDays: number;
  acceptance: string;
  difficulties: Pick<DifficultyStat, 'solved' | 'total'>[];
}

export interface ContributionDay {
  dateIso: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface GitHubActivity {
  updatedAt: number;
  totalContributions: number;
  longestStreak: number;
  repos: number;
  stars: number;
  days: ContributionDay[];
}

/**
 * Sample placeholder data for layout & visual review.
 * Swap these values with Dev Vardhan's real bio and education later.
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

export const difficultyStyles = [
  {
    id: 'easy',
    label: 'Easy',
    color: '#46c88a',
    lip: '#2e9e69',
    tint: '#dcf8e9',
  },
  {
    id: 'medium',
    label: 'Medium',
    color: '#ffbe3d',
    lip: '#d99318',
    tint: '#fff3cd',
  },
  {
    id: 'hard',
    label: 'Hard',
    color: '#ff6f8b',
    lip: '#d94865',
    tint: '#ffe1e8',
  },
] as const;

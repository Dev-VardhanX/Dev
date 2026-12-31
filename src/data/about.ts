export interface EducationEntry {
  degree: string;
  school: string;
  period: string;
  detail: string;
  accent: string;
}

export interface AboutProfile {
  name: string;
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
  days: ContributionDay[];
}

export const ABOUT_PROFILE: AboutProfile = {
  name: 'Dev Vardhan',
  role: 'Android Developer & CS Student',
  location: 'India',
  bio: 'I build Android apps and study computer science at RKGIT in Ghaziabad, where I specialize in AI and machine learning.',
  tags: ['Android', 'AI / ML', 'Web Development'],
  education: [
    {
      degree: 'B.Tech. in Computer Science and Engineering (AI & ML)',
      school: 'Raj Kumar Goel Institute of Technology (RKGIT), Ghaziabad · Affiliated with AKTU',
      period: 'Expected graduation 2029',
      detail: '8.68 CPI',
      accent: '#58b4f2',
    },
    {
      degree: 'Class XII · CBSE',
      school: 'T.R.S. Public School, Atroli, Hapur',
      period: '2024',
      detail: '71.8%',
      accent: '#ff87a8',
    },
    {
      degree: 'Class X · CBSE',
      school: 'T.R.S. Public School, Atroli, Hapur',
      period: '2022',
      detail: '90.7%',
      accent: '#46c88a',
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

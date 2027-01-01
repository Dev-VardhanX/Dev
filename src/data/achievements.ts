export interface AchievementRecord {
  title: string;
  shortTitle?: string;
  issuer: string;
  date: string;
  outcome: string;
  imageUrl: string;
  aspect: number;
}

export const ACHIEVEMENTS: AchievementRecord[] = [
  {
    title: 'Binary Hacks 4.0',
    issuer: 'The Binary Club, RKGIT',
    date: '22–24 September',
    outcome: 'Participation',
    imageUrl: '/certificates/binary-hacks.png',
    aspect: 962 / 685,
  },
  {
    title: 'Algorithm Odyssey',
    issuer: 'RKGIT',
    date: '31 August 2026',
    outcome: 'Second place',
    imageUrl: '/certificates/algorithm-odyssey.png',
    aspect: 968 / 715,
  },
  {
    title: 'Programming, Data Structures and Algorithms Using Python',
    shortTitle: 'NPTEL Python',
    issuer: 'NPTEL, IIT Madras',
    date: 'July–September 2026',
    outcome: 'Elite · 84% · Top 1%',
    imageUrl: '/certificates/nptel-python.png',
    aspect: 1800 / 1274,
  },
  {
    title: 'Tech Heist',
    issuer: 'Nebula Society, RKGIT',
    date: '13 October 2026',
    outcome: 'Volunteer appreciation',
    imageUrl: '/certificates/tech-heist.png',
    // The scan has 54px of empty space on either side of its gold frame.
    aspect: (1264 - 2 * 54) / 843,
  },
  {
    title: 'SGU HACKX 1.0',
    issuer: 'SDGI Global University',
    date: '23–24 October 2026',
    outcome: '36-hour hackathon participation',
    imageUrl: '/certificates/sgu-hackx.png',
    aspect: 945 / 707,
  },
];

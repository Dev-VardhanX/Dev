export interface AchievementRecord {
  id: string;
  title: string;
  issuer: string;
  date: string;
  outcome: string;
  imageUrl?: string;
  imageAlt?: string;
  credentialUrl?: string;
  isSample: boolean;
}

// Fictional entries for layout review. Real certificates can supply imageUrl.
// All entries sit fixed side-by-side on the single clothesline rope.
export const SAMPLE_ACHIEVEMENTS: AchievementRecord[] = [
  ['Neural Nights', 'Orbit Collective', 'Jul 2026', 'AI challenge winner'],
  ['Code in Bloom', 'Petal Works', 'Aug 2026', 'Open source contributor'],
  ['Mobile Makers', 'Tide Studio', 'Sep 2026', 'Design sprint finalist'],
  ['App Jam', 'Pixel Grove', 'Nov 2026', 'Best prototype'],
  ['Pocket Hack', 'Pebble Labs', 'Feb 2026', 'Hackathon finalist'],
].map(([title, issuer, date, outcome], index) => ({
  id: 'sample-' + index, title, issuer, date, outcome, isSample: true,
}));

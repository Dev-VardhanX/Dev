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
export const SAMPLE_ACHIEVEMENTS: AchievementRecord[] = [
  ['Pocket Hack', 'Pebble Labs', 'Feb 2026', 'Hackathon finalist'],
  ['Android Studio', 'Mint Academy', 'Apr 2026', 'Workshop completion'],
  ['Build for Good', 'Sunrise Guild', 'May 2026', 'Community award'],
  ['Neural Nights', 'Orbit Collective', 'Jul 2026', 'AI challenge winner'],
  ['Code in Bloom', 'Petal Works', 'Aug 2026', 'Open source contributor'],
  ['Mobile Makers', 'Tide Studio', 'Sep 2026', 'Design sprint finalist'],
  ['App Jam', 'Pixel Grove', 'Nov 2026', 'Best prototype'],
].map(([title, issuer, date, outcome], index) => ({
  id: 'sample-' + index, title, issuer, date, outcome, isSample: true,
}));

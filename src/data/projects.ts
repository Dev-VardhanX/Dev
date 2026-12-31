export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  tech: string[];
  alt: string;
  demo?: string;
  screenshot: string;
  palette: 'mint' | 'lavender' | 'pink' | 'gold' | 'sky';
  isPhoneShot?: boolean;
  isSample?: boolean;
}

// Keep real approved projects at the front; sample cards fill out the 5-card fan for preview.
export const sampleProjects: ProjectRecord[] = [
  {
    id: 'sprout',
    name: 'Sprout',
    description: 'A focus timer for study sessions. Settle in for 25 minutes and earn leaves for your little desk plant.',
    tech: ['Kotlin', 'Jetpack Compose', 'Room'],
    alt: 'Sprout’s 25-minute timer above a smiling seedling in a meadow',
    demo: '/projects/demo.html?sprout',
    screenshot: '/projects/sprout.svg',
    palette: 'mint',
    isPhoneShot: true,
    isSample: true,
  },
  {
    id: 'forecast',
    name: 'Pocket Forecast',
    description: 'A weather app for planning an evening out. Compare temperatures and watch how quickly it cools after sunset.',
    tech: ['Kotlin', 'Retrofit', 'Jetpack Compose'],
    alt: 'A sunset over hills with the evening forecast for Bengaluru',
    demo: '/projects/demo.html?forecast',
    screenshot: '/projects/forecast.svg',
    palette: 'lavender',
    isPhoneShot: true,
    isSample: true,
  },
  {
    id: 'sample-03',
    name: 'Sample Project 03',
    description: 'Placeholder slot for an upcoming Android or creative app showcase card.',
    tech: ['Sample', 'Coming soon'],
    alt: 'Soft pink placeholder preview frame for a future project',
    screenshot: '/projects/sample-03.svg',
    palette: 'pink',
    isSample: true,
  },
  {
    id: 'sample-04',
    name: 'Sample Project 04',
    description: 'Placeholder slot for another featured project with screenshot and links.',
    tech: ['Sample', 'Coming soon'],
    alt: 'Soft sunny gold placeholder preview frame for a future project',
    screenshot: '/projects/sample-04.svg',
    palette: 'gold',
    isSample: true,
  },
  {
    id: 'sample-05',
    name: 'Sample Project 05',
    description: 'Placeholder slot rounding out the five-card fanned showcase deck.',
    tech: ['Sample', 'Coming soon'],
    alt: 'Soft sky-blue placeholder preview frame for a future project',
    screenshot: '/projects/sample-05.svg',
    palette: 'sky',
    isSample: true,
  },
];

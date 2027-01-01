export interface ProjectDetails {
  icon: string;
  subtitle: string;
  role: string;
  store: string;
  gallery: { src: string; caption: string; phone?: boolean }[];
  sections: { title: string; body: string }[];
}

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
  details?: ProjectDetails;
}

const valueShot = (name: string, caption: string, phone = false) => ({
  src: `/projects/value/${name}.png`, caption, phone,
});

// Keep real approved projects at the front; sample cards fill out the 5-card fan for preview.
export const projects: ProjectRecord[] = [
  {
    id: 'value',
    name: 'VALUE',
    description: 'A monochrome Android timer and stopwatch with seven ways to watch time pass.',
    tech: ['Kotlin', 'Jetpack Compose', 'Material 3', 'DataStore', 'Android Foreground Services', 'Exact Alarms', 'Python'],
    alt: 'VALUE counting down from five minutes inside a white ring',
    screenshot: '/projects/value/circle.png',
    palette: 'sky',
    isPhoneShot: true,
    details: {
      icon: '/projects/value/icon.png',
      subtitle: 'Minimalist Monochrome Timer & Stopwatch',
      role: 'Solo personal project',
      store: 'https://play.google.com/store/apps/details?id=com.devvardhan.value',
      gallery: [
        valueShot('circle', 'Circle countdown', true),
        valueShot('hourglass', 'Hourglass countdown', true),
        valueShot('laps', 'Stopwatch and lap splits', true),
        valueShot('setup', 'Setting a five-minute timer', true),
        valueShot('overview', 'VALUE at a glance'),
        valueShot('styles', 'Seven timer styles'),
        valueShot('controls', 'Duration controls'),
        valueShot('fullscreen', 'Portrait and landscape'),
        valueShot('stopwatches', 'Four stopwatch styles'),
        valueShot('sounds', 'Custom alarm sounds'),
        valueShot('settings', 'Style and alarm settings'),
      ],
      sections: [
        {
          title: 'Seven ways to see time',
          body: 'I kept the palette black and white and let motion show how much time is left. Watch sand fall through an hourglass, a wave recede, or a grid fade one dot at a time. You can also preview a circle, concentric rings, a flip clock and a rolling scoreboard before going full screen.',
        },
        {
          title: 'Two clocks, one screen',
          body: 'Switch between a countdown and the stopwatch while both keep running. The stopwatch measures hundredths of a second and records up to 99 laps, highlighting the fastest and slowest splits.',
        },
        {
          title: 'Behind the build',
          body: 'I separated timekeeping from animation. Each frame reads Android’s elapsedRealtime clock, so a skipped frame doesn’t cost a second. A foreground service keeps controls on the lock screen, and an exact alarm handles the finish.',
        },
        {
          title: 'Private by design',
          body: 'VALUE works entirely on your phone. It asks for no network permission and has no ads, accounts or tracking.',
        },
      ],
    },
  },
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
];

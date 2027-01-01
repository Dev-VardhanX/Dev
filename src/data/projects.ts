export interface ProjectDetails {
  icon: string;
  subtitle: string;
  role: string;
  store: string;
  status?: string;
  storeLabel?: string;
  secondaryStore?: { url: string; label: string };
  caption?: string;
  sideShots: string[];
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
  palette: 'mint' | 'lavender' | 'pink' | 'gold' | 'sky' | 'coral' | 'lime' | 'sunny' | 'indigo' | 'violet' | 'plum' | 'neon';
  isPhoneShot?: boolean;
  isSample?: boolean;
  details?: ProjectDetails;
}

export const projects: ProjectRecord[] = [
  {
    id: 'value',
    name: 'VALUE',
    description: 'Watch time pass in seven styles, or track laps to the hundredth of a second.',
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
      sideShots: ['/projects/value/hourglass.png', '/projects/value/laps.png'],
      sections: [
        {
          title: 'A quieter clock',
          body: 'I used motion to show how much time is left. Watch an hourglass empty, a wave recede or a grid fade one dot at a time.',
        },
        {
          title: 'Two clocks at once',
          body: 'Start a timer, then switch to the stopwatch. Both keep running. Record up to 99 laps and compare your fastest and slowest splits.',
        },
        {
          title: 'Behind the build',
          body: 'I separated timekeeping from animation. Every frame reads Android’s elapsed clock, so dropped frames don’t change the countdown. A foreground service handles lock-screen controls and an exact alarm signals the finish.',
        },
        {
          title: 'In this preview',
          body: 'The Android app works offline without ads, accounts or tracking. The preview uses browser tones and only sounds alarms while the demo is open.',
        },
      ],
    },
  },
  {
    id: 'picedit',
    name: 'PicEdit',
    description: 'Crop, compress and clean up photos with 14 offline tools.',
    tech: ['Kotlin', 'Jetpack Compose', 'ONNX Runtime', 'Material 3', 'Navigation Compose', 'DataStore', 'ExifInterface', 'Coil', 'Google Play Billing', 'U-2-Net (u2netp)'],
    alt: 'PicEdit showing its Print-Shop home poster grid and offline photo tools',
    screenshot: '/projects/picedit/shot-home.png',
    palette: 'coral',
    isPhoneShot: true,
    details: {
      icon: '/projects/picedit/icon.webp',
      subtitle: 'Offline Image Toolkit · 14 Tools, Zero Uploads',
      role: 'Solo personal project',
      status: 'Under review',
      store: 'https://play.google.com/store/apps/details?id=com.devvardhan.imagetoolkit',
      storeLabel: 'Google Play (under review) ↗',
      caption: 'Try the app · Open any tool, swap themes, or upload a photo',
      sideShots: [
        '/projects/picedit/shot-prosheet.png',
        '/projects/picedit/shot-adjust.png',
      ],
      sections: [
        {
          title: 'A smaller file, a private photo',
          body: 'I built PicEdit for jobs like fitting a photo under an upload limit or removing GPS coordinates before sharing it. The Android app works offline.',
        },
        {
          title: 'Try it',
          body: 'Choose a target file size, turn several photos into one PDF or arrange passport photos on a print sheet.',
        },
        {
          title: 'Behind the build',
          body: 'I kept the crop, resize and color calculations in Kotlin modules that I could test separately. The Android app runs U-2-Net on the device for background removal and requests no internet permission.',
        },
        {
          title: 'In this preview',
          body: 'Photo edits run in your browser. Pro unlock is simulated, and background removal uses a sample sneaker.',
        },
      ],
    },
  },
  {
    id: 'tilo',
    name: 'Tilo',
    description: 'Mix 105 widgets with nine themes to design your home screen.',
    tech: ['Kotlin', 'Jetpack Compose', 'Room', 'Material 3', 'DataStore', 'WorkManager', 'ExifInterface', 'Google Play Billing', 'KSP'],
    alt: 'Tilo showing its Explore widget library, live Day Trip theme editor, and wallpapers',
    screenshot: '/projects/tilo/shot-explore.png',
    palette: 'lime',
    isPhoneShot: true,
    details: {
      icon: '/projects/tilo/icon.svg',
      subtitle: 'Widgets & Wallpapers · 105 Active Widgets, 9 Themes',
      role: 'Solo personal project',
      status: 'Closed testing',
      store: '',
      caption: 'Try the app · Finish the setup guide, customize a live widget, or browse wallpapers',
      sideShots: [
        '/projects/tilo/shot-editor.png',
        '/projects/tilo/shot-wallpapers.png',
      ],
      sections: [
        {
          title: 'One layout, many looks',
          body: 'I separated widget layouts from their colors and textures. Pick a clock or a planner and try a new theme without rebuilding your home screen.',
        },
        {
          title: 'Try it',
          body: 'Set up a live clock, start a Pomodoro timer or save a favorite wallpaper. The preview includes 32 widgets and 12 wallpapers.',
        },
        {
          title: 'Behind the build',
          body: 'I draw widgets on Android Canvas and store their configuration in Room. A custom backup flow handles the fact that Android assigns new widget IDs after a restore.',
        },
        {
          title: 'In this preview',
          body: 'Launcher pinning, system data, billing and backups are simulated. The Android library includes 105 active widgets and 24 wallpapers.',
        },
      ],
    },
  },
  {
    id: 'liltnib',
    name: 'LiltNib',
    description: 'Draw a pattern and hear it loop as music.',
    tech: ['Kotlin', 'Jetpack Compose', 'AudioTrack Synth', 'Material 3', 'ExifInterface', 'Play Billing', 'WAV/MIDI/MP4 Export'],
    alt: 'LiltNib showing the frog mascot home screen, musical drawing canvas, and song library',
    screenshot: '/projects/liltnib/shot-home.png',
    palette: 'sunny',
    isPhoneShot: true,
    details: {
      icon: '/projects/liltnib/icon-fg.png',
      subtitle: 'Musical Drawing Studio · Draw Your Sound',
      role: 'Solo personal project',
      status: 'Closed testing',
      store: '',
      caption: 'Try the app · Turn on sound, draw on the paper, or tap Ode to Joy',
      sideShots: [
        '/projects/liltnib/shot-mandala.png',
        '/projects/liltnib/shot-song.png',
      ],
      sections: [
        {
          title: 'Draw a loop',
          body: 'I wanted to make composing feel like doodling. Draw from left to right to place notes in time. Move up or down to change the pitch.',
        },
        {
          title: 'Try it',
          body: 'Draw a single stroke in Mandala mode and listen to how its reflections change the rhythm.',
        },
        {
          title: 'Behind the build',
          body: 'I trace every grid cell a stroke crosses, even between pointer events. Fast gestures still trigger the notes they pass through. The Android app supports 24 voices and nine color palettes.',
        },
        {
          title: 'In this preview',
          body: 'The browser synthesizes the sound and saves sketches locally. The Android app also supports tracing, multiple frames and audio and video export.',
        },
      ],
    },
  },
  {
    id: 'snapshop',
    name: 'SnapShop',
    description: 'Compare prices across Indian stores using a photo or a search.',
    tech: ['Kotlin', 'Jetpack Compose', 'Room', 'Gemini 1.5 Flash', 'SerpApi', 'CameraX', 'ML Kit Image Labeling', 'Retrofit', 'OkHttp', 'Coil', 'Navigation Compose', 'Material 3'],
    alt: 'SnapShop showing its claymorphic home screen, product search grid, and product details',
    screenshot: '/projects/snapshop/shot-home.webp',
    palette: 'indigo',
    isPhoneShot: true,
    details: {
      icon: '/projects/snapshop/icon.webp',
      subtitle: 'Visual Shopping & Smart Price Comparison',
      role: 'Solo personal project',
      status: 'APK download',
      store: 'https://github.com/Dev-VardhanX/SnapShop/releases/download/v1.0.0/SnapShop.apk',
      storeLabel: 'Download APK (v1.0.0) ↗',
      secondaryStore: {
        url: 'https://github.com/Dev-VardhanX/SnapShop',
        label: 'View on GitHub ↗',
      },
      caption: 'Try the app · Search products, filter deals, scan a sample photo, or save to wishlist',
      sideShots: [
        '/projects/snapshop/shot-results.webp',
        '/projects/snapshop/shot-details.webp',
      ],
      sections: [
        {
          title: 'From a photo to a price',
          body: 'I built SnapShop to compare listings across Indian retailers. Start with a photo or a few keywords, narrow the results by price and save items to a wishlist.',
        },
        {
          title: 'In this preview',
          body: 'Search and scanning use a sample catalog. Deal buttons show the merchant URL. Your wishlist and history stay in this browser.',
        },
        {
          title: 'Behind the build',
          body: 'On Android, CameraX and ML Kit handle image capture and labeling. I combined Gemini and SerpApi for search and used Room to store recent items, searches and favorites.',
        },
      ],
    },
  },
  {
    id: 'unikart',
    name: 'UniKart',
    description: 'Buy, rent or swap textbooks and gear with other students.',
    tech: ['Kotlin', 'Jetpack Compose', 'Firebase Auth', 'Cloud Firestore', 'Dagger Hilt', 'Cloudinary', 'Retrofit', 'OkHttp', 'Coil 3', 'Material 3'],
    alt: 'UniKart showing its campus marketplace home feed, Explore filters, and midnight-navy sign-in screen',
    screenshot: '/projects/unikart/shot-home.webp',
    palette: 'violet',
    isPhoneShot: true,
    details: {
      icon: '/projects/unikart/icon.webp',
      subtitle: 'Campus Exchange Hub · Buy, Sell, Rent & Exchange',
      role: 'Solo personal project',
      status: 'GitHub',
      store: 'https://github.com/Dev-VardhanX/UniKart-Campus-Exchange-Hub',
      storeLabel: 'View on GitHub ↗',
      caption: 'Try the app · Browse, filter by Sell/Rent/Exchange, post a listing, or sign out to view Login',
      sideShots: [
        '/projects/unikart/shot-explore.webp',
        '/projects/unikart/shot-login.webp',
      ],
      sections: [
        {
          title: 'A marketplace for campus',
          body: 'Students can sell a textbook, rent a calculator or trade lab gear. I made it possible to offer the same item in more than one way.',
        },
        {
          title: 'Try it',
          body: 'Filter by rent or exchange, post a listing and mark it sold. You can also sign out to explore the login flow.',
        },
        {
          title: 'Behind the build',
          body: 'I separated listing rules from the Compose screens with Kotlin use cases and Hilt. Firebase handles accounts and listing data, and Cloudinary stores photos.',
        },
        {
          title: 'In this preview',
          body: 'A demo student account and browser storage replace live services. Listings stay local and no messages are sent.',
        },
      ],
    },
  },
  {
    id: 'pyazlens',
    name: 'PyazLens',
    description: 'Measure onions and spot defects from a single photo.',
    tech: ['Kotlin', 'YOLO11n-seg', 'FastAPI', 'Jetpack Compose', 'CameraX', 'Retrofit', 'OpenCV', 'EfficientNet-B0', 'Firebase Auth', 'Supabase'],
    alt: 'PyazLens showing its onion inspection home screen, masked segmentation result, and analytics',
    screenshot: '/projects/pyazlens/shot-home.webp',
    palette: 'plum',
    isPhoneShot: true,
    details: {
      icon: '/projects/pyazlens/icon.webp',
      subtitle: 'Flagship Ecosystem · Android, AI/ML & Backend',
      role: 'Android App · AI/ML Models · Backend APIs (Team Web Portal)',
      status: 'Team project',
      store: 'https://pyazlens.vercel.app',
      storeLabel: 'Live Web Portal ↗',
      secondaryStore: {
        url: 'https://github.com/Dev-VardhanX/PyazLens',
        label: 'GitHub Repo ↗',
      },
      caption: 'Explore all 5 tabs · Overview, Mobile App, AI / ML, Backend & Architecture, Web Portal',
      sideShots: [
        '/projects/pyazlens/shot-result.webp',
        '/projects/pyazlens/shot-stats.webp',
      ],
      sections: [],
    },
  },
  {
    id: 'connect4',
    name: 'Connect 4',
    description: 'Challenge a friend to four in a row or watch a live match.',
    tech: ['Socket.IO', 'Express 5', 'Web Audio API', 'Node.js', 'HTML5', 'CSS3', 'JavaScript'],
    alt: 'Connect 4 Multiplayer active match on a dark neon glassmorphic 6×7 board',
    screenshot: '/projects/connect4/shot-active.webp',
    palette: 'neon',
    isPhoneShot: false,
    details: {
      icon: '/projects/connect4/icon.svg',
      subtitle: 'Realtime Neon Multiplayer Arena',
      role: 'Solo web game',
      status: 'Web game',
      store: 'https://connect-4-ut2k.onrender.com/',
      storeLabel: 'Play Game ↗',
      secondaryStore: {
        url: 'https://github.com/Dev-VardhanX/Connect-4',
        label: 'GitHub ↗',
      },
      sideShots: [],
      sections: [],
    },
  },
];

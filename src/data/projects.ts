export interface ProjectDetails {
  icon: string;
  subtitle: string;
  role: string;
  store: string;
  status?: string;
  storeLabel?: string;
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
  palette: 'mint' | 'lavender' | 'pink' | 'gold' | 'sky' | 'coral';
  isPhoneShot?: boolean;
  isSample?: boolean;
  details?: ProjectDetails;
}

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
      sideShots: ['/projects/value/hourglass.png', '/projects/value/laps.png'],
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
    id: 'picedit',
    name: 'PicEdit',
    description: 'An offline Android image toolkit with 14 tools—from compression and EXIF cleanup to background removal and PDFs.',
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
          title: 'Overview',
          body: 'PicEdit is a 14-tool Android image editor and utility built to work completely offline. It covers everyday fixes—compress, resize, crop, convert, images to PDF, and EXIF inspection/removal—alongside eight Pro tools: background remover, watermark, color adjustments, markup, stitch, split, collage, and passport photos.',
        },
        {
          title: 'The idea',
          body: 'Simple photo chores like shrinking a JPEG under a size limit, stripping GPS coordinates, or laying out passport photos often push you toward ad-heavy apps or web uploaders. PicEdit puts those tools in one native Kotlin app with no internet permission at all.',
        },
        {
          title: 'Key features',
          body: 'Free tools cover quality or target-KB compression, pixel/percent resizing with Fit/Fill/Stretch modes, free and fixed-ratio cropping with rotate/flip, JPG/PNG/WebP conversion, multi-photo PDF creation, and EXIF/GPS inspection and cleanup. Pro tools add local background cutout with U-2-Net, text/logo watermarking, a 4×5 color matrix + 256-entry tone LUT editor with 10 presets, annotation & pixelation markup, vertical/horizontal stitching, exact grid splitting (1×2 to 5×5), 21 collage templates, and print-ready passport sheets.',
        },
        {
          title: 'Design',
          body: 'I paired a dark obsidian studio shell (#0A0A0A) and coral accents (#F45F3C) with Print-Shop pastel tool posters drawn on a shared 140×100 vector canvas. Home headings use a compact display typeface while controls stay in the system sans font. The Pro sheet animates its halftone paper background to match each tool’s color, and Settings switches between System, Light, Dark, and pure-black AMOLED themes.',
        },
        {
          title: 'Behind the build',
          body: 'Core algorithms live in pure Kotlin modules—AdjustmentMath, CropMath, ResizeCalculator, SplitMath, and SettingsValidation—decoupled from Android classes. The manifest explicitly strips INTERNET, ACCESS_NETWORK_STATE, and ONNX Runtime’s telemetry initializer at build time so every operation stays local.',
        },
        {
          title: 'My contribution',
          body: 'Solo developer—I designed the UI, built the Compose screens and custom Canvas splash/posters, implemented the image processing math and pipelines, integrated DataStore preferences, Play Billing, and bundled ONNX Runtime inference.',
        },
        {
          title: 'Notes on this web preview',
          body: 'All six free tools and most Pro editors run directly in your browser using Canvas, a client-side PDF writer, and a JPEG APP1 EXIF reader. Play Billing is replaced with a local “demo unlock” toggle so you can try Pro tools safely. Because the u2netp.onnx weights are omitted from this portfolio repo, Background Remover demonstrates the cutout using PicEdit’s bundled sneaker preview assets, and MediaStore saving/foreground batch notifications map to direct browser downloads.',
        },
      ],
    },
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

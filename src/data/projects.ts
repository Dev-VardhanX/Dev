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
    id: 'tilo',
    name: 'Tilo',
    description: 'An Android widget and wallpaper studio with 105 active widgets, nine Day Trip themes, and live customization.',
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
          title: 'Overview',
          body: 'Tilo is a native Android widgets and wallpapers app with 121 registered widget providers (105 active in the Explore library plus 16 retired compatibility entries) alongside 24 bundled wallpapers. Categories span Clocks, Today & calendar, Weather & sky, Plan & focus, Timers & routines, Device controls, Personal touches, and more.',
        },
        {
          title: 'The idea',
          body: 'Most widget packs scatter styles across rigid one-off templates. Tilo separates widget layouts from visual looks through a shared theme layer so you can swap any widget between nine cohesive palettes—and even bulk-apply a single look to every widget placed on your home screen with one-step undo.',
        },
        {
          title: 'Key features',
          body: 'Explore organizes widgets into horizontal category carousels, a category drawer, saved favorites, Free/Pro filters, and multi-word search. Tapping any widget opens a live editor with real-time theme previews across Day Trip, Moonbeam, Linen, Matcha, Honey, Sorbet, Lagoon, Ember, and Aurora. My Widgets lists placed instances with bulk “Apply look to all” and undo, while Wallpapers pairs 8 original geometric prints with 16 scenic backdrops.',
        },
        {
          title: 'Design',
          body: 'The app shell pairs warm paper cream (#F6F5EF / #FAF9F4), charcoal ink (#1C1C1A), acid-lime (#E0FA63) active pills, and soft pastel onboarding accents with crisp geometric widgets. Display headings use Space Grotesk Bold and metadata uses Space Mono Bold, with Zilla Slab and Barlow Condensed bundled for theme styles.',
        },
        {
          title: 'Behind the build',
          body: 'Built on Jetpack Compose, AppWidget providers rendered via custom Canvas drawing (`DayTrip` & `TripTheme`), Room for local widget data, DataStore for preferences, WorkManager for scheduled refreshes, and Play Billing for a one-time Pro unlock. `allowBackup` is disabled because Android widget IDs do not survive restore across devices; a local backup/restore flow handles migration instead.',
        },
        {
          title: 'My contribution',
          body: 'Solo developer—I designed the visual system and 4-tile launcher icon, built the Compose UI and onboarding guide, implemented the Canvas widget renderers, Room/DataStore persistence, Play Billing integration, and wallpaper library.',
        },
        {
          title: 'Notes on this web preview',
          body: 'Tilo’s Android app has no separate splash screen—it opens straight into the Setup Guide on first launch or Explore thereafter. This portfolio adds a brief 4-tile geometric logo intro (derived from `trip_logo.xml`) before launching the real Setup Guide. Thirty-two representative widgets and twelve wallpapers are bundled here to keep the lazy chunk light; widgets like Analog Clock, Daybook Clock, Counter, Tasks, Sticky Note, Pomodoro, Battery, and Year Progress run live in the editor. Native launcher pinning, Room backup, NotificationListenerService (Music), UsageStatsManager (Screen Time), and Play Billing are simulated locally.',
        },
      ],
    },
  },
  {
    id: 'liltnib',
    name: 'LiltNib',
    description: 'Draw lines, shapes, and mandalas on a 32×20 musical canvas and hear them loop across synthesized instruments.',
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
          title: 'Overview',
          body: 'LiltNib turns a 32×20 drawing canvas into a looping musical instrument. Every stroke maps to pitch and time—draw left to right for melody, paint vertically for chords, or switch into Mandala radial symmetry mode to turn geometric art into looping polyrhythms.',
        },
        {
          title: 'The idea',
          body: 'Music sequencers usually look like spreadsheets. I wanted a tactile toybox where drawing feels playful and immediate—sketches play back notes right under your finger, built-in songs let you hear how melodies look on the grid, and every voice shares one deterministic sample engine for live playback and export.',
        },
        {
          title: 'Key features',
          body: 'Android includes 24 synthesized and recorded voices across nine families (Piano, Guitar, Organ, Drums, Mallets, Synth, Winds, Brass, Strings), 3–16-fold Mandala symmetry with mirroring, nine color palettes, multi-frame sequence mode, built-in songs (Ode to Joy, Jingle Bells, Lantern Trail, Kite Race, Violet Hour), step-by-step tracing templates, and WAV, MIDI, PNG, and MP4 export.',
        },
        {
          title: 'Design',
          body: 'Bright sky-blue backdrops (#A8DEFF), warm cream beveled toy keys (#FFF3DE), sunny yellow (#FFDB48), cherry accents (#FF6859), a rainbow Fredoka wordmark, and a custom frog mascot keep the studio inviting without heavy chrome.',
        },
        {
          title: 'Behind the build',
          body: 'Core music logic sits in pure Kotlin: `Grid.kt` ray-marches every pointer segment across grid cell boundaries so fast swipes never skip columns, `Creative.kt` maps Cartesian points to polar coordinates before symmetry transforms, and `Synth.kt` builds reusable voice waveforms with soft peak limiting.',
        },
        {
          title: 'My contribution',
          body: 'Solo developer—I designed the toy-key UI and vector artwork, built the Compose drawing studio and onboarding tour, wrote the grid/symmetry engine, audio synthesizer, loop clock, song transcriptions, and export pipeline.',
        },
        {
          title: 'Notes on this web preview',
          body: 'This browser version runs a live Web Audio API synthesizer modeled on `Synth.kt`, exact `Grid.kt` boundary-crossing hit detection, `Creative.kt` Mandala symmetry, expanding note blooms, all nine color palettes, localStorage sketch saving, PNG export, and all five built-in song melodies. The Android app additionally bundles recorded PCM samples, multi-frame sequencing, tracing templates, 24 voices, and WAV/MIDI/MP4 export.',
        },
      ],
    },
  },
  {
    id: 'snapshop',
    name: 'SnapShop',
    description: 'Snap any item or search by text to compare prices across Indian stores in a tactile claymorphic Android app.',
    tech: ['Kotlin', 'Jetpack Compose', 'Room', 'Gemini 1.5 Flash', 'SerpApi', 'CameraX', 'ML Kit Image Labeling', 'Retrofit', 'OkHttp', 'Coil', 'Navigation Compose', 'Material 3'],
    alt: 'SnapShop showing its claymorphic home screen, product search grid, and product details',
    screenshot: '/projects/snapshop/shot-home.webp',
    palette: 'indigo',
    isPhoneShot: true,
    details: {
      icon: '/projects/snapshop/icon.webp',
      subtitle: 'Visual Shopping & Smart Price Comparison',
      role: 'Solo personal project',
      status: 'GitHub APK',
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
          title: 'Overview',
          body: 'SnapShop is a native Android shopping and price-comparison app built around visual search. Not published on Google Play—it ships directly as an APK from GitHub Releases. Point your camera at a product, pick a photo from your gallery, or type a query to compare listings, ratings, and direct merchant links across Indian retailers.',
        },
        {
          title: 'The idea',
          body: 'Finding the exact listing and best store price for something you see in person usually takes bouncing between shopping apps and typing vague guesses. SnapShop pairs multimodal product recognition with Google Shopping aggregation so one photo or query resolves straight to clean store links.',
        },
        {
          title: 'Key features',
          body: 'Home includes a clay-inset search bar, quick Photo and Gallery visual search actions, Recent Searches chips, a Recently Viewed horizontal carousel, and seven shopping categories. Visual Search runs CameraX capture with Gemini 1.5 Flash recognition, multi-tier query expansion, and an on-device ML Kit Image Labeling fallback. Search Results renders a two-column clay grid with skeleton loading, Sort & Filter bottom sheet (price range, minimum rating, store filter, sort order), Wishlist persistence, Search History with relative timestamps, Product Details with similar-offer comparison, and a direct merchant URL resolver.',
        },
        {
          title: 'Design',
          body: 'Every surface uses a custom 4-layer claymorphism engine in ClaymorphicSystem.kt—combining a tinted outer drop shadow (#7B83C4 at 25%), soft white top-left highlight, diagonal body gradient, and inner bevel shading drawn with drawWithCache and even-odd shadow rings. Search inputs, active filter chips, and the selected bottom-nav pill invert the lighting (`inset = true`) to feel physically pressed into the #ECEEF9 canvas.',
        },
        {
          title: 'Behind the build',
          body: 'Structured around MVVM and Clean Architecture with Room (Wishlist, Search History, Recently Viewed), Retrofit/OkHttp, Coil, CameraX, and Jetpack Compose Navigation. MerchantUrlResolver unwraps single- and double-encoded Google redirect links, strips tracking parameters, and builds direct search deep-links for Flipkart, Amazon.in, Myntra, Croma, Reliance Digital, Tata CLiQ, Meesho, Nykaa, AJIO, and JioMart. RecognizedProductInfo deduplicates words and avoids repeating brand names in algorithmic fallback queries.',
        },
        {
          title: 'My contribution',
          body: 'Solo developer—I designed the 4-layer clay UI system and brand logo integration, built all nine Compose screens and ViewModels, implemented the Gemini Vision + ML Kit fallback pipeline, Room persistence, SerpApi shopping repository, and MerchantUrlResolver with unit tests.',
        },
        {
          title: 'Notes on this web preview',
          body: 'All nine screens, navigation, local persistence (wishlist, recently viewed, search history), Sort & Filter math, numeric price parsing, query generation, and MerchantUrlResolver run directly in the browser using TypeScript ports of the Kotlin classes. Because Gemini, SerpApi, and live keys stay out of this public portfolio, live network calls and CameraX/ML Kit inference are simulated with a curated local Indian e-commerce catalog, studio vector product art, and instant sample photo scanning (plus local image upload preview). Tapping View Deal displays the resolved direct merchant URL safely instead of placing orders.',
        },
      ],
    },
  },
  {
    id: 'unikart',
    name: 'UniKart',
    description: 'A campus marketplace for students to buy, sell, rent, and exchange books, electronics, notes, and dorm essentials.',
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
          title: 'Overview',
          body: 'UniKart is a native Android campus exchange app built for college students to buy, sell, rent, and barter academic gear and hostel essentials—covering Books, Electronics, Fashion, Furniture, Notes, Sports, Stationery, and Others.',
        },
        {
          title: 'The idea',
          body: 'Textbooks, scientific calculators, drafters, and lab coats are expensive to buy new for a single semester, yet general classifieds are noisy and poorly structured for short-term rentals or note swaps. UniKart models Sell, Rent, and Exchange inside one listing schema with direct student contact.',
        },
        {
          title: 'Key features',
          body: 'Listings support multi-mode tagging (Sell, Rent with duration, or Exchange for a target item). Home displays a 2-column feed with heart bookmarking and SOLD badges. Explore pairs real-time title/description search with an animated collapsible filter drawer (Type, 8 Categories, and ₹0–₹10,000 price slider). Item Details supports multi-photo horizontal scrolling, seller info, owner Edit/Delete/Mark as Sold actions, and one-tap WhatsApp pre-filled deep links. My Listings segments your posts into All, Available, and Sold, while Login/Register handle Email/Password and Google Sign-In.',
        },
        {
          title: 'Design',
          body: 'The authentication flow uses a bold midnight-navy header (#0D0D2B) with cobalt-blue CTAs (#0056FF) and cyan switches, while the marketplace switches into clean Material 3 light purple (#6650A4 / #EADDFF) with a lavender centered + FAB (#C19DE7) tucked over the bottom NavigationBar on Home.',
        },
        {
          title: 'Behind the build',
          body: 'Organized into Clean Architecture layers (data, domain use cases, presentation ViewModels) wired with Dagger Hilt. Firestore snapshots stream reactively through Kotlin callbackFlow, Cloudinary handles multi-image uploads via Retrofit multipart requests, and Credential Manager + Firebase Auth manage persistent sessions.',
        },
        {
          title: 'My contribution',
          body: 'Solo developer—I designed the logo and Compose UI, architected the Hilt DI and domain use cases, integrated Firebase Auth (Email + Google One-Tap), Cloud Firestore repositories, Cloudinary uploads, and WhatsApp deep-linking.',
        },
        {
          title: 'Notes on this web preview',
          body: 'UniKart has no separate splash screen on Android—MainActivity routes directly to Login or Home. This showcase plays a brief storefront awning intro built from UniKart’s transparent logo mark before dropping into a signed-in demo student account (tap Account → Logout to test Login/Register). All listing CRUD, SOLD toggling, favourites, animated Explore filtering, form validation, and WhatsApp URI generation run locally in the browser via localStorage; Firebase Auth, Firestore, and Cloudinary uploads are simulated locally so no real accounts or messages are touched.',
        },
      ],
    },
  },
  {
    id: 'pyazlens',
    name: 'PyazLens',
    description: 'SIH26031 onion inspection ecosystem: Android app, 2-stage AI pipeline, and FastAPI backend.',
    tech: ['Kotlin', 'YOLO11n-seg', 'FastAPI', 'Jetpack Compose', 'CameraX', 'Retrofit', 'OpenCV', 'EfficientNet-B0', 'Firebase Auth', 'Supabase'],
    alt: 'PyazLens showing its onion inspection home screen, masked segmentation result, and analytics',
    screenshot: '/projects/pyazlens/shot-home.webp',
    palette: 'plum',
    isPhoneShot: true,
    details: {
      icon: '/projects/pyazlens/icon.webp',
      subtitle: 'Flagship Ecosystem · Android, AI/ML & Backend',
      role: 'Android App · AI/ML Models · Backend APIs (Team Web Portal)',
      status: 'SIH26031',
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
    description: 'Real-time multiplayer neon Connect 4 with secret room codes, spectator mode, and rematch sync.',
    tech: ['Socket.IO', 'Express 5', 'Web Audio API', 'Node.js', 'HTML5', 'CSS3', 'JavaScript'],
    alt: 'Connect 4 Multiplayer active match on a dark neon glassmorphic 6×7 board',
    screenshot: '/projects/connect4/shot-active.webp',
    palette: 'neon',
    isPhoneShot: false,
    details: {
      icon: '/projects/connect4/icon.svg',
      subtitle: 'Realtime Neon Multiplayer Arena',
      role: 'Solo web game',
      status: 'Web Game',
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

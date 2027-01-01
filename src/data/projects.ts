export interface ProjectDetails {
  icon: string;
  title?: string;
  subtitle: string;
  role: string;
  store: string;
  status?: string;
  storeLabel?: string;
  secondaryStore?: { url: string; label: string };
  caption?: string;
  sideShots: string[];
  sections: {
    title: string;
    body: string;
    points?: { label: string; text: string }[];
  }[];
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  pageTitle: string;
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
    pageTitle: 'VALUE | Minimalist Android Timer and Stopwatch',
    description: 'My first app on Google Play. A free, monochrome timer and stopwatch.',
    tech: ['Kotlin', 'Jetpack Compose', 'Material 3', 'DataStore', 'Android Foreground Services', 'Exact Alarms', 'Python'],
    alt: 'VALUE counting down from five minutes inside a white ring',
    screenshot: '/projects/value/circle.png',
    palette: 'sky',
    isPhoneShot: true,
    details: {
      icon: '/projects/value/icon.png',
      subtitle: 'A minimalist timer and stopwatch. My first Android app on Google Play.',
      role: 'Solo personal project',
      status: 'Free',
      store: 'https://play.google.com/store/apps/details?id=com.devvardhan.value',
      caption: 'Try the timer or stopwatch. This preview uses browser tones and sounds alarms only while the demo is open.',
      sideShots: ['/projects/value/hourglass.png', '/projects/value/laps.png'],
      sections: [
        {
          title: 'Why I built VALUE',
          body: 'I’d built a few Android apps, including a weather app, but I’d never published one. I kept wondering why anyone would choose my weather app over the one already on their phone.',
        },
        {
          title: 'Starting small',
          body: 'I picked something I use all the time. A timer should be easy to read and stay out of the way. I kept the interface black and white and put the personality into how time passes, from sand falling through an hourglass to the digits on a flip clock.',
        },
        {
          title: 'What it offers',
          body: 'VALUE works offline and is completely free. No ads, accounts, tracking or payments.',
          points: [
            { label: 'Timer', text: 'Choose from seven styles, go full screen and pick a custom alarm sound.' },
            { label: 'Stopwatch', text: 'Choose from four styles and record up to 99 laps. Your fastest and slowest splits are highlighted.' },
            { label: 'Both at once', text: 'Switch between the timer and stopwatch without interrupting either one.' },
          ],
        },
        {
          title: 'My first Play Store rejection',
          body: 'I’d made the GitHub repository hosting my privacy policy private. The link I submitted with the app no longer worked, and Google Play rejected my first submission. I made the repository public again, resubmitted VALUE and got it published. That’s when I learned how much there is to shipping an app after the code is done.',
        },
        {
          title: 'What’s next',
          body: 'I’m considering home screen widgets so you can start a timer without opening the app.',
        },
      ],
    },
  },
  {
    id: 'picedit',
    name: 'PicEdit',
    pageTitle: 'PicEdit | Offline Photo Toolkit for Android',
    description: 'Edit photos offline on Android. No ads, no account, no uploads.',
    tech: ['Kotlin', 'Jetpack Compose', 'Material 3', 'Play Billing', 'Google Play Console'],
    alt: 'PicEdit showing its Print-Shop home poster grid and offline photo tools',
    screenshot: '/projects/picedit/shot-home.png',
    palette: 'coral',
    isPhoneShot: true,
    details: {
      icon: '/projects/picedit/icon.webp',
      title: 'PicEdit: Photo Toolkit',
      subtitle: 'An offline Android photo toolkit. No ads, no account, and your photos never leave your phone.',
      role: 'Solo personal project',
      status: 'Live',
      store: 'https://play.google.com/store/apps/details?id=com.devvardhan.imagetoolkit',
      storeLabel: 'Google Play ↗',
      caption: 'Try a tool with a photo from your device. Edits stay in this browser. Pro is simulated, and background removal uses a sample photo.',
      sideShots: [
        '/projects/picedit/shot-prosheet.png',
        '/projects/picedit/shot-adjust.png',
      ],
      sections: [
        {
          title: 'Why I made PicEdit',
          body: 'When a form asks for a smaller photo, I don’t want to send it to another website or sit through ads. I wanted one app where I could resize a photo, make a PDF or remove location data right on my phone.',
        },
        {
          title: 'What you can do',
          body: 'Every tool works offline and saves a new file, so your original stays untouched.',
          points: [
            { label: 'Free', text: 'Compress, resize, crop or convert photos, turn images into PDFs, and view or remove EXIF data.' },
            { label: 'Pro · one-time purchase', text: 'Remove backgrounds, add watermarks, adjust colors, mark up photos, stitch or split images, make collages and passport photos, and save presets.' },
          ],
        },
        {
          title: 'From testing to release',
          body: 'Before shipping, I tested how PicEdit handled real photos, purchases and refunds on Android devices.',
          points: [
            { label: 'Privacy', text: 'The Android app doesn’t request internet access. Photo processing happens on the device.' },
            { label: 'Lossless cleanup', text: 'PicEdit removes EXIF and GPS data from JPEG, PNG and WebP files without re-encoding the image. It checks each output to make sure the data is gone.' },
            { label: 'Background removal', text: 'I chose a 4.4 MB model over a 170 MB one to keep the download small and run everything offline.' },
            { label: 'Play Billing', text: 'I used Google Play’s test cards to check purchases, refunds and restoring the one-time Pro unlock.' },
            { label: 'Releases', text: 'I ran a closed test with at least 12 testers and shipped signed, R8-optimized builds from 1.0.0 through 1.0.2.' },
          ],
        },
        {
          title: 'The WhatsApp photos that broke the tool',
          body: 'Testers sent me photos from WhatsApp that the EXIF cleaner couldn’t handle. The parser expected a JPEG to store the image in one pass, but these files used several. Once the parser could handle multi-scan JPEGs, I tested the fix with synthetic files and shipped it in version 1.0.2.',
        },
        {
          title: 'What I learned',
          body: 'Now I test with photos people actually share between phones. Closed testing taught me to check Play policies and billing early. For every new tool, I ask whether it can work without sending a photo anywhere.',
        },
      ],
    },
  },
  {
    id: 'tilo',
    name: 'Tilo',
    pageTitle: 'Tilo | Matching Android Home Screen Widgets',
    description: 'Give all your widgets the same look with one tap.',
    tech: ['Kotlin', 'Jetpack Compose', 'Room', 'Material 3', 'DataStore', 'WorkManager', 'ExifInterface', 'Google Play Billing', 'KSP'],
    alt: 'Tilo showing its Explore widget library, live Day Trip theme editor, and wallpapers',
    screenshot: '/projects/tilo/shot-explore.png',
    palette: 'lime',
    isPhoneShot: true,
    details: {
      icon: '/projects/tilo/icon.svg',
      subtitle: '105 widgets, nine themes and 24 wallpapers for your Android home screen.',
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
          title: 'It started with a timer',
          body: 'I was thinking about adding a home screen widget to VALUE, my timer app. Then I thought, why stop at a timer? I could build a separate app with a whole collection of widgets that look good together. That’s how Tilo started.',
        },
        {
          title: 'One theme for the whole set',
          body: 'I designed Tilo so you can pick the widgets you actually use and make them match in one go. Pick a theme under “Apply look to all.” Your clock, planner and timer keep their layouts while their colors and textures change together.',
        },
        {
          title: 'Behind the build',
          body: 'Tilo draws each widget with Android Canvas and saves its settings in Room. When Android gives a restored widget a new ID, Tilo matches it back to its saved settings.',
        },
        {
          title: 'In this preview',
          body: 'Try a live clock, start a Pomodoro timer or browse 32 widgets and 12 wallpapers. Adding widgets to the home screen, system data, purchases and backups are simulated here.',
        },
      ],
    },
  },
  {
    id: 'liltnib',
    name: 'LiltNib',
    pageTitle: 'LiltNib | Draw Music on Android',
    description: 'Draw a pattern and hear it loop as music.',
    tech: ['Kotlin', 'Jetpack Compose', 'AudioTrack Synth', 'Material 3', 'ExifInterface', 'Play Billing', 'WAV/MIDI/MP4 Export'],
    alt: 'LiltNib showing the frog mascot home screen, musical drawing canvas, and song library',
    screenshot: '/projects/liltnib/shot-home.png',
    palette: 'sunny',
    isPhoneShot: true,
    details: {
      icon: '/projects/liltnib/icon-fg.png',
      subtitle: 'Draw a line, hear a melody, then add another stroke to change the loop.',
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
          title: 'Why I made LiltNib',
          body: 'I watched my little brother play with an app that turned drawings into music. He’d start drawing, and just as he got into it, another ad would pop up. I loved the idea of making music with a doodle. I wanted him to have more time to actually play.',
        },
        {
          title: 'A challenge I set myself',
          body: 'Could I earn a little from the app without making my brother sit through an ad every few strokes? LiltNib was my first app with ads, so I was learning how to add them while figuring out how often to show them. I went with occasional ads and an optional paid subscription.',
        },
        {
          title: 'How a drawing becomes music',
          body: 'Draw from left to right to place notes in time. Move up for higher notes and down for lower ones. When the loop starts over, add another line and listen to what changes.',
        },
        {
          title: 'Try it',
          body: 'Draw a single stroke in Mandala mode and listen to how its reflections change the rhythm.',
        },
        {
          title: 'Behind the build',
          body: 'LiltNib checks every grid cell a stroke crosses, even when you draw quickly. That way, a fast swipe still plays the notes in between. The Android app supports 24 voices and nine color palettes.',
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
    pageTitle: 'SnapShop | Visual Product Search and Price Comparison',
    description: 'Search with one photo and compare prices across Indian stores.',
    tech: ['Kotlin', 'Jetpack Compose', 'Room', 'Gemini Flash', 'SerpApi', 'CameraX', 'ML Kit Image Labeling', 'Retrofit', 'OkHttp', 'Coil', 'Navigation Compose', 'Material 3'],
    alt: 'SnapShop showing its claymorphic home screen, product search grid, and product details',
    screenshot: '/projects/snapshop/shot-home.webp',
    palette: 'indigo',
    isPhoneShot: true,
    details: {
      icon: '/projects/snapshop/icon.webp',
      subtitle: 'Take a photo of a product and see what different stores charge for it.',
      role: 'Third-semester project',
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
          title: 'Why I built SnapShop',
          body: 'In my third semester, we had to build a project for college. I wanted to make something I’d still use after I handed it in.',
        },
        {
          title: 'One photo, one search',
          body: 'Say you spot a pair of shoes you like, but all you have is a picture. To compare prices, you end up searching for the same photo in one shopping app after another. I built SnapShop to bring those results together so you can compare prices side by side, filter by budget and save your favorites.',
        },
        {
          title: 'Where to get it',
          body: 'You can download the Android app from GitHub Releases or browse the source code on GitHub. I’d like to make a few more improvements before I decide whether to publish it on Google Play.',
        },
        {
          title: 'In this preview',
          body: 'Search and scanning use a sample catalog. Deal buttons show the merchant URL. Your wishlist and history stay in this browser.',
        },
        {
          title: 'Behind the build',
          body: 'CameraX captures the photo and ML Kit labels what’s in it. Gemini and SerpApi help find matching listings. Room keeps recent searches and favorites on your phone.',
        },
      ],
    },
  },
  {
    id: 'unikart',
    name: 'UniKart',
    pageTitle: 'UniKart | Student Marketplace for College Campuses',
    description: 'Buy, rent or swap textbooks and gear with other students.',
    tech: ['Kotlin', 'Jetpack Compose', 'Firebase Auth', 'Cloud Firestore', 'Dagger Hilt', 'Cloudinary', 'Retrofit', 'OkHttp', 'Coil 3', 'Material 3'],
    alt: 'UniKart showing its campus marketplace home feed, Explore filters, and midnight-navy sign-in screen',
    screenshot: '/projects/unikart/shot-home.webp',
    palette: 'violet',
    isPhoneShot: true,
    details: {
      icon: '/projects/unikart/icon.webp',
      subtitle: 'A campus marketplace where students can buy, sell, rent or swap everyday college essentials.',
      role: 'First hackathon · Year one',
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
          title: 'It started in our group chat',
          body: 'In my first year of college, we had a big group chat for our batch. Every so often, someone would post a message asking if anyone wanted to buy their old calculator. Our college didn’t have a dedicated place for that, so when my first hackathon came around, I decided to build one.',
        },
        {
          title: 'What if you needed it a week later?',
          body: 'By the time you needed a calculator, that message could be buried under a week of conversation. With UniKart, you could browse listings, filter by sale, rental or exchange, and see what was still available. Students could even offer the same item for both sale and rent.',
        },
        {
          title: 'Where it ended up',
          body: 'I never got to launch UniKart on campus. It’s still the project I remember from my first hackathon, and you can explore the demo here or check out the code on GitHub.',
        },
        {
          title: 'Behind the build',
          body: 'The listing rules live in Kotlin use cases, separate from the Compose screens. Firebase handles accounts and listing data, and Cloudinary stores photos.',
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
    pageTitle: 'PyazLens | AI Onion Grading for Smart India Hackathon',
    description: 'Measure onions and spot defects from a single photo.',
    tech: ['Kotlin', 'YOLO11n-seg', 'FastAPI', 'Jetpack Compose', 'CameraX', 'Retrofit', 'OpenCV', 'EfficientNet-B0', 'Firebase Auth', 'Supabase'],
    alt: 'PyazLens showing its onion inspection home screen, masked segmentation result, and analytics',
    screenshot: '/projects/pyazlens/shot-home.webp',
    palette: 'plum',
    isPhoneShot: true,
    details: {
      icon: '/projects/pyazlens/icon.webp',
      subtitle: 'Onion grading for Smart India Hackathon 2026',
      role: 'Android app, AI models and backend · Team of six',
      status: 'Team project',
      store: 'https://pyazlens.vercel.app',
      storeLabel: 'Live Web Portal ↗',
      secondaryStore: {
        url: 'https://github.com/Dev-VardhanX/PyazLens',
        label: 'GitHub Repo ↗',
      },
      caption: 'Try an inspection with a sample photo.',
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
    pageTitle: 'Connect 4 | Multiplayer Web Game',
    description: 'Challenge a friend to four in a row. Play with the sound on.',
    tech: ['Socket.IO', 'Express 5', 'Web Audio API', 'Node.js', 'HTML5', 'CSS3', 'JavaScript'],
    alt: 'Connect 4 Multiplayer active match on a dark neon glassmorphic 6×7 board',
    screenshot: '/projects/connect4/shot-active.webp',
    palette: 'neon',
    isPhoneShot: false,
    details: {
      icon: '/projects/connect4/icon.svg',
      subtitle: 'Grab a friend and turn up the volume.',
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

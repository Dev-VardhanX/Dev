// Verified curated catalog of 32 real Tilo widgets across the 7 Home categories,
// 12 real wallpapers (8 original geometric prints + 4 scenic), and exact font licenses.

export interface TiloWidgetEntry {
  id: string;
  name: string;
  category: string;
  description: string;
  sizes: string[];
  wide: boolean;
  isPro: boolean;
  preview: string;
  interactive?: boolean;
}

export interface TiloWallpaperEntry {
  id: string;
  name: string;
  caption: string;
  src: string;
  isPro: boolean;
}

export const TILO_CATEGORIES: readonly string[] = [
  'Clocks',
  'Today & calendar',
  'Weather & sky',
  'Plan & focus',
  'Timers & routines',
  'Device controls',
  'Personal touches',
];

export const TILO_WIDGETS: readonly TiloWidgetEntry[] = [
  // Clocks
  { id: 'analog_clock', name: 'Analog clock', category: 'Clocks', description: 'Bold hands, chunky 12/3/6/9 ticks, zero clutter.', sizes: ['2×2'], wide: false, isPro: false, preview: '/projects/tilo/preview_analog_clock.png', interactive: true },
  { id: 'split_clock', name: 'Split clock', category: 'Clocks', description: 'Stacked hours and minutes with bold typography.', sizes: ['2×2'], wide: false, isPro: false, preview: '/projects/tilo/preview_split_clock.png', interactive: true },
  { id: 'daybook_clock', name: 'Daybook clock', category: 'Clocks', description: 'Color-banded weekday banner, digital time, and full date.', sizes: ['4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_daybook_clock.png', interactive: true },
  { id: 'ribbon_clock', name: 'Ribbon clock', category: 'Clocks', description: 'Compact single-row ribbon time strip.', sizes: ['4×1'], wide: true, isPro: false, preview: '/projects/tilo/preview_ribbon_clock.png' },
  { id: 'precision_clock', name: 'Precision clock', category: 'Clocks', description: 'Crisp tabular readout with date metadata.', sizes: ['4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_precision_clock.png', interactive: true },
  { id: 'world_clock', name: 'World clock', category: 'Clocks', description: 'Two exact time zones with custom city labels.', sizes: ['4×1', '4×2'], wide: true, isPro: true, preview: '/projects/tilo/preview_world_clock.png' },

  // Today & calendar
  { id: 'next_seven', name: 'Next seven', category: 'Today & calendar', description: 'Rolling seven-day strip highlighting today.', sizes: ['4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_next_seven.png' },
  { id: 'calendar', name: 'Calendar', category: 'Today & calendar', description: 'Oversized day block with month and weekday.', sizes: ['2×2'], wide: false, isPro: false, preview: '/projects/tilo/preview_calendar.png' },
  { id: 'month_calendar', name: 'Month calendar', category: 'Today & calendar', description: 'Full month grid or week strip, today highlighted.', sizes: ['4×4', '4×2'], wide: false, isPro: false, preview: '/projects/tilo/preview_month_calendar.png' },
  { id: 'countdown', name: 'Countdown', category: 'Today & calendar', description: 'Track exams, trips, birthdays, and deadlines.', sizes: ['2×1', '2×2'], wide: false, isPro: true, preview: '/projects/tilo/preview_countdown.png' },
  { id: 'quarter_progress', name: 'Quarter progress', category: 'Today & calendar', description: 'Visual completion track for the current quarter.', sizes: ['4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_quarter_progress.png' },
  { id: 'year_progress', name: 'Year / day progress', category: 'Today & calendar', description: 'Dot grid and percentage for year, month, week, or day.', sizes: ['2×1', '4×1'], wide: true, isPro: false, preview: '/projects/tilo/preview_year_progress.png', interactive: true },

  // Weather & sky
  { id: 'weather_clock', name: 'Weather clock', category: 'Weather & sky', description: 'Digital time, analog face, and live weather.', sizes: ['4×2'], wide: true, isPro: true, preview: '/projects/tilo/preview_weather_clock.png' },
  { id: 'hourly_rain', name: 'Hourly rain', category: 'Weather & sky', description: 'Upcoming precipitation bars at a glance.', sizes: ['4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_hourly_rain.png' },
  { id: 'moon_phase', name: 'Moon phase', category: 'Weather & sky', description: 'Offline Canvas-drawn lunar phase and illumination.', sizes: ['2×2'], wide: false, isPro: true, preview: '/projects/tilo/preview_moon_phase.png' },
  { id: 'golden_hour', name: 'Golden hour', category: 'Weather & sky', description: 'Sunrise, sunset, and golden light windows.', sizes: ['4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_golden_hour.png' },

  // Plan & focus
  { id: 'tasks', name: 'Tasks', category: 'Plan & focus', description: 'Checklist you can tick straight from home.', sizes: ['2×2', '4×2'], wide: false, isPro: true, preview: '/projects/tilo/preview_tasks.png', interactive: true },
  { id: 'sticky_note', name: 'Sticky note', category: 'Plan & focus', description: 'Editable home-screen note that stays sharp.', sizes: ['2×2', '4×2'], wide: false, isPro: false, preview: '/projects/tilo/preview_sticky_note.png', interactive: true },
  { id: 'pomodoro', name: 'Pomodoro', category: 'Plan & focus', description: 'Focused 25-minute work sprint timer.', sizes: ['2×2'], wide: false, isPro: false, preview: '/projects/tilo/preview_pomodoro.png', interactive: true },
  { id: 'habit_streak', name: 'Habit streak', category: 'Plan & focus', description: 'Tap today’s box on home screen; 7 or 30-day grid.', sizes: ['2×2', '4×2'], wide: false, isPro: true, preview: '/projects/tilo/preview_habit_streak.png' },

  // Timers & routines
  { id: 'kitchen_timers', name: 'Kitchen timers', category: 'Timers & routines', description: 'Multi-slot cooking timers side by side.', sizes: ['4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_kitchen_timers.png' },
  { id: 'stopwatch_timer', name: 'Stopwatch / timer', category: 'Timers & routines', description: 'Exact chronometer with start, stop, and reset buttons.', sizes: ['2×2'], wide: false, isPro: true, preview: '/projects/tilo/preview_stopwatch_timer.png' },
  { id: 'water_log', name: 'Water log', category: 'Timers & routines', description: 'Daily hydration tracker with quick tap increments.', sizes: ['2×2'], wide: false, isPro: false, preview: '/projects/tilo/preview_water_log.png' },
  { id: 'counter', name: 'Counter', category: 'Timers & routines', description: 'Tap + / − on home screen with optional daily reset.', sizes: ['2×1', '2×2'], wide: false, isPro: true, preview: '/projects/tilo/preview_counter.png', interactive: true },

  // Device controls
  { id: 'battery', name: 'Battery', category: 'Device controls', description: 'Big percentage, charging bolt, segmented bar.', sizes: ['2×1', '4×1'], wide: true, isPro: false, preview: '/projects/tilo/preview_battery.png', interactive: true },
  { id: 'music', name: 'Music player', category: 'Device controls', description: 'Now playing track and playback controls.', sizes: ['4×2'], wide: true, isPro: true, preview: '/projects/tilo/preview_music.png' },
  { id: 'shortcuts', name: 'Shortcuts', category: 'Device controls', description: 'Flashlight plus quick settings launchers.', sizes: ['2×2', '4×1'], wide: false, isPro: true, preview: '/projects/tilo/preview_shortcuts.png' },
  { id: 'screen_time', name: 'Screen time', category: 'Device controls', description: 'Today’s total phone usage at a glance.', sizes: ['2×2', '4×2'], wide: false, isPro: true, preview: '/projects/tilo/preview_screen_time.png' },

  // Personal touches
  { id: 'photo_frame', name: 'Photo frame', category: 'Personal touches', description: 'Frame a favorite photo without storage permission.', sizes: ['2×2', '4×2'], wide: false, isPro: true, preview: '/projects/tilo/preview_photo_frame.png' },
  { id: 'quote_of_day', name: 'Quote of the day', category: 'Personal touches', description: 'One bundled offline quote every day with attribution.', sizes: ['4×1', '4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_quote_of_day.png' },
  { id: 'typography_poster', name: 'Typography poster', category: 'Personal touches', description: 'Bold editorial word card for your home screen.', sizes: ['4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_typography_poster.png' },
  { id: 'color_palette', name: 'Color palette', category: 'Personal touches', description: 'Curated swatch strip matching your wallpaper.', sizes: ['4×2'], wide: true, isPro: false, preview: '/projects/tilo/preview_color_palette.png' },
];

export const TILO_WALLPAPERS: readonly TiloWallpaperEntry[] = [
  { id: 'paper_grid', name: 'Paper Grid', caption: 'Warm editorial drafting grid', src: '/projects/tilo/wp_paper_grid.webp', isPro: false },
  { id: 'ink_grid', name: 'Ink Grid', caption: 'Dark matte architectural lines', src: '/projects/tilo/wp_ink_grid.webp', isPro: false },
  { id: 'concrete_dots', name: 'Concrete Dots', caption: 'Soft stone dot matrix', src: '/projects/tilo/wp_concrete_dots.webp', isPro: false },
  { id: 'summit', name: 'First Light', caption: 'Scenic ridge backdrop', src: '/projects/tilo/wp_summit.webp', isPro: false },
  { id: 'ember', name: 'Ember', caption: 'Warm gradient wash', src: '/projects/tilo/wp_ember.webp', isPro: false },
  { id: 'acid_blocks', name: 'Acid Blocks', caption: 'Charcoal frames with lime accent', src: '/projects/tilo/wp_acid_blocks.webp', isPro: true },
  { id: 'taxi_stripes', name: 'Taxi Stripes', caption: 'Bold yellow signal banding', src: '/projects/tilo/wp_taxi_stripes.webp', isPro: true },
  { id: 'bubblegum_frame', name: 'Bubblegum Frame', caption: 'Playful pink border poster', src: '/projects/tilo/wp_bubblegum_frame.webp', isPro: true },
  { id: 'cobalt_blueprint', name: 'Cobalt Blueprint', caption: 'Deep blue schematic grid', src: '/projects/tilo/wp_cobalt_blueprint.webp', isPro: true },
  { id: 'signal_split', name: 'Signal Split', caption: 'Hard-edged orange block split', src: '/projects/tilo/wp_signal_split.webp', isPro: true },
  { id: 'aurora', name: 'Aurora', caption: 'Soft mint-teal night glow', src: '/projects/tilo/wp_aurora.webp', isPro: true },
  { id: 'lapis', name: 'Lapis', caption: 'Deep cobalt atmospheric tone', src: '/projects/tilo/wp_lapis.webp', isPro: true },
];

export const TILO_FONT_LICENSES = [
  { name: 'Space Grotesk', license: 'SIL Open Font License 1.1', file: 'OFL_SpaceGrotesk.txt' },
  { name: 'Space Mono', license: 'SIL Open Font License 1.1', file: 'OFL_SpaceMono.txt' },
  { name: 'Zilla Slab', license: 'SIL Open Font License 1.1', file: 'OFL_ZillaSlab.txt' },
  { name: 'Barlow Condensed', license: 'SIL Open Font License 1.1', file: 'OFL_BarlowCondensed.txt' },
] as const;

export const findTiloWidget = (id: string) => TILO_WIDGETS.find((w) => w.id === id);
export const findTiloWallpaper = (id: string) => TILO_WALLPAPERS.find((w) => w.id === id);

// Exact ports of Tilo's StylePresets (StylePreset.kt) and TripTheme (TripTheme.kt).

export interface TiloPreset {
  id: string;
  name: string;
  isPro: boolean;
  paletteId: string;
  dark: string;
  light: string;
  accent: string;
  secondary: string;
  rounding: number;
  night: boolean;
  fontStyle: 'sans' | 'serif' | 'condensed';
}

export const TILO_PRESETS: readonly TiloPreset[] = [
  // 3 Free presets
  {
    id: 'paper_classic',
    name: 'Day Trip',
    isPro: false,
    paletteId: 'paper',
    dark: '#191917',
    light: '#FCF9EE',
    accent: '#FF582E',
    secondary: '#E0FA62',
    rounding: 1.0,
    night: false,
    fontStyle: 'sans',
  },
  {
    id: 'ink_night',
    name: 'Moonbeam',
    isPro: false,
    paletteId: 'ink',
    dark: '#171734',
    light: '#F2F1FF',
    accent: '#C0AAFF',
    secondary: '#8CF5DB',
    rounding: 1.3,
    night: true,
    fontStyle: 'sans',
  },
  {
    id: 'paper_flat',
    name: 'Linen',
    isPro: false,
    paletteId: 'paper',
    dark: '#352822',
    light: '#FFF5DE',
    accent: '#FF9869',
    secondary: '#C6DAAB',
    rounding: 0.48,
    night: false,
    fontStyle: 'serif',
  },

  // 6 Pro presets
  {
    id: 'acid_slab',
    name: 'Matcha',
    isPro: true,
    paletteId: 'lime',
    dark: '#122D24',
    light: '#F4FFEF',
    accent: '#B5F53D',
    secondary: '#73EAC6',
    rounding: 0.72,
    night: false,
    fontStyle: 'condensed',
  },
  {
    id: 'taxi_block',
    name: 'Honey',
    isPro: true,
    paletteId: 'yellow',
    dark: '#382019',
    light: '#FFF4D9',
    accent: '#FFB543',
    secondary: '#FFDB82',
    rounding: 1.55,
    night: false,
    fontStyle: 'serif',
  },
  {
    id: 'bubblegum_punch',
    name: 'Sorbet',
    isPro: true,
    paletteId: 'pink',
    dark: '#401631',
    light: '#FFF0F6',
    accent: '#FF8DB5',
    secondary: '#F3BEFF',
    rounding: 1.8,
    night: false,
    fontStyle: 'sans',
  },
  {
    id: 'cobalt_bold',
    name: 'Lagoon',
    isPro: true,
    paletteId: 'blue',
    dark: '#10265C',
    light: '#F0FAFF',
    accent: '#76CFFF',
    secondary: '#ABEBFF',
    rounding: 0.55,
    night: false,
    fontStyle: 'condensed',
  },
  {
    id: 'signal_flat',
    name: 'Ember',
    isPro: true,
    paletteId: 'orange',
    dark: '#311F29',
    light: '#FFF7EC',
    accent: '#FF8969',
    secondary: '#FFD775',
    rounding: 0.28,
    night: false,
    fontStyle: 'sans',
  },
  {
    id: 'concrete_dark',
    name: 'Aurora',
    isPro: true,
    paletteId: 'concrete',
    dark: '#192828',
    light: '#E8FFF7',
    accent: '#65E8CA',
    secondary: '#D6F997',
    rounding: 0.85,
    night: true,
    fontStyle: 'serif',
  },
];

export function presetById(id: string | null | undefined): TiloPreset {
  return TILO_PRESETS.find((p) => p.id === id) ?? TILO_PRESETS[0];
}

export function computeYearProgress(now: Date = new Date()): {
  dayOfYear: number;
  totalDays: number;
  percent: number;
  daysLeft: number;
} {
  const year = now.getFullYear();
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const totalDays = isLeap ? 366 : 365;
  const start = new Date(year, 0, 1);
  const diffMs = now.getTime() - start.getTime();
  const dayOfYear = Math.min(totalDays, Math.max(1, Math.floor(diffMs / 86_400_000) + 1));
  const percent = Math.round((dayOfYear / totalDays) * 1000) / 10;
  return { dayOfYear, totalDays, percent, daysLeft: totalDays - dayOfYear };
}

export function filterWidgets<T extends { id: string; name: string; category: string; description: string; isPro: boolean }>(
  items: readonly T[],
  page: string,
  query: string,
  savedIds: ReadonlySet<string>
): T[] {
  const q = query.trim().toLowerCase();
  const words = q ? q.split(/\s+/).filter(Boolean) : [];
  return items.filter((item) => {
    if (words.length > 0) {
      const hay = `${item.category} ${item.name} ${item.description}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    }
    if (page === 'All' || page === 'Home') return true;
    if (page === 'Saved') return savedIds.has(item.id);
    if (page === 'Free') return !item.isPro;
    if (page === 'Pro') return item.isPro;
    return item.category === page;
  });
}

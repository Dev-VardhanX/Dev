// Pure TypeScript ports of LiltNib's music theory, grid ray-marching, Mandala symmetry,
// palettes (Artwork.kt), instruments (StudioScreen.kt), and built-in songs (Songs.kt).

export const COLUMNS = 32;
export const ROWS = 20;

export const ROOTS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;

export type ScaleId = 'Pentatonic' | 'Major' | 'Minor';

export const SCALES: Record<ScaleId, readonly number[]> = {
  Pentatonic: [0, 2, 4, 7, 9],
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
};

export function scaleOffset(scale: ScaleId, row: number): number {
  const steps = SCALES[scale];
  return 12 * Math.floor(row / steps.length) + steps[row % steps.length];
}

export function rowToFreq(row: number, root: number, scale: ScaleId, isBass = false): number {
  const degree = root + scaleOffset(scale, row);
  const base = isBass ? 65.4064 : 261.6256;
  return base * Math.pow(2, (degree - 12) / 12);
}

export type PenId = 'Marimba' | 'Piano' | 'Guitar' | 'Kalimba' | 'Bells' | 'Flute' | 'Pad' | 'Bass' | 'Drums';

export interface PenInfo {
  id: PenId;
  color: string;
  percussion?: boolean;
  bass?: boolean;
}

export const PENS: readonly PenInfo[] = [
  { id: 'Marimba', color: '#D9513A' },
  { id: 'Piano', color: '#3357AC' },
  { id: 'Guitar', color: '#A04E23' },
  { id: 'Kalimba', color: '#1674BD' },
  { id: 'Bells', color: '#B56A02' },
  { id: 'Flute', color: '#008574' },
  { id: 'Pad', color: '#087D70' },
  { id: 'Bass', color: '#50427E', bass: true },
  { id: 'Drums', color: '#9E472B', percussion: true },
];

export const penColor = (id: PenId) => PENS.find((p) => p.id === id)?.color ?? '#D9513A';

export type PaletteId = 'Paper' | 'Peach' | 'Lagoon' | 'Twilight' | 'Neon' | 'Sky' | 'Rose' | 'Forest' | 'Midnight';

export interface LnPalette {
  id: PaletteId;
  paper: string;
  ink: string;
  accent: string;
  dark: boolean;
}

export const PALETTES: readonly LnPalette[] = [
  { id: 'Paper', paper: '#FFFEFA', ink: '#282247', accent: '#6042D9', dark: false },
  { id: 'Peach', paper: '#FFE9DE', ink: '#282247', accent: '#AA3E4D', dark: false },
  { id: 'Lagoon', paper: '#DEF9F2', ink: '#282247', accent: '#006D64', dark: false },
  { id: 'Sky', paper: '#EAF4FF', ink: '#282247', accent: '#1954A9', dark: false },
  { id: 'Rose', paper: '#FFEDF5', ink: '#282247', accent: '#A62660', dark: false },
  { id: 'Twilight', paper: '#29243D', ink: '#F8F3FF', accent: '#C5AEFF', dark: true },
  { id: 'Neon', paper: '#10162B', ink: '#F8F3FF', accent: '#5CEEE6', dark: true },
  { id: 'Forest', paper: '#112F2D', ink: '#F8F3FF', accent: '#92E7AD', dark: true },
  { id: 'Midnight', paper: '#171920', ink: '#F8F3FF', accent: '#FFCA7B', dark: true },
];

export const paletteById = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];

export interface Pt { x: number; y: number; }
export interface LnStroke {
  points: Pt[];
  pen: PenId;
  width?: number;
  radial?: boolean;
  folds?: number;
  mirror?: boolean;
}

export const pointColumn = (p: Pt) => Math.max(0, Math.min(COLUMNS - 1, Math.floor(p.x * COLUMNS)));
export const pointRow = (p: Pt) => ROWS - 1 - Math.max(0, Math.min(ROWS - 1, Math.floor(p.y * ROWS)));

// Symmetry map from Creative.kt (reflection happens before rotation).
export function symmetryPoint(p: Pt, folds: number, mirror: boolean, index: number): Pt {
  const deg = (360 * (index % folds)) / folds;
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const sign = index >= folds && mirror ? -1 : 1;
  const x = (p.x - 0.5) * sign;
  const y = p.y - 0.5;
  return { x: 0.5 + c * x - s * y, y: 0.5 + s * x + c * y };
}

export function polar(p: Pt): Pt {
  const x = p.x - 0.5;
  const y = p.y - 0.5;
  const phase = Math.atan2(x, -y) / (2 * Math.PI);
  const col = Math.min(0.999999, phase - Math.floor(phase));
  const row = Math.max(0, Math.min(1, 1 - 2 * Math.hypot(x, y)));
  return { x: col, y: row };
}

// Exact grid boundary crossing sampler from Grid.kt so fast swipes never skip columns.
export function hitColumns(points: readonly Pt[]): number[] {
  const cols = new Array<number>(COLUMNS).fill(0);
  const add = (p: Pt) => {
    cols[pointColumn(p)] |= 1 << pointRow(p);
  };
  if (!points.length) return cols;
  add(points[0]);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const cuts = [0, 1];
    const cross = (from: number, to: number, count: number) => {
      if (from === to) return;
      for (let k = 1; k < count; k++) {
        const t = (k / count - from) / (to - from);
        if (t > 0 && t < 1) cuts.push(t);
      }
    };
    cross(a.x, b.x, COLUMNS);
    cross(a.y, b.y, ROWS);
    cuts.sort((u, v) => u - v);
    for (let k = 1; k < cuts.length; k++) {
      const t = (cuts[k] + cuts[k - 1]) / 2;
      add({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    add(b);
  }
  return cols;
}

export function compileColumnNotes(strokes: readonly LnStroke[]): Array<Array<{ row: number; pen: PenId }>> {
  const out: Array<Array<{ row: number; pen: PenId }>> = Array.from({ length: COLUMNS }, () => []);
  const seen = Array.from({ length: COLUMNS }, () => new Set<string>());

  const push = (col: number, row: number, pen: PenId) => {
    const key = `${row}:${pen}`;
    if (!seen[col].has(key)) {
      seen[col].add(key);
      out[col].push({ row, pen });
    }
  };

  for (const stroke of strokes) {
    if (stroke.radial) {
      const folds = stroke.folds ?? 6;
      const copies = folds * (stroke.mirror ? 2 : 1);
      for (const p of stroke.points) {
        if (Math.hypot(p.x - 0.5, p.y - 0.5) < 0.02) continue;
        for (let i = 0; i < copies; i++) {
          const hit = polar(symmetryPoint(p, folds, Boolean(stroke.mirror), i));
          push(pointColumn(hit), pointRow(hit), stroke.pen);
        }
      }
    } else {
      const cols = hitColumns(stroke.points);
      cols.forEach((mask, c) => {
        for (let r = 0; r < ROWS; r++) {
          if (mask & (1 << r)) push(c, r, stroke.pen);
        }
      });
    }
  }
  return out;
}

// Built-in Songs verbatim from library/Songs.kt (first phrase per song, 32 eighth-note slots).
export interface SongPreset {
  id: string;
  name: string;
  root: number;
  bpm: number;
  scale: ScaleId;
  pen: PenId;
  palette: PaletteId;
  pattern: string;
}

export const BUILTIN_SONGS: readonly SongPreset[] = [
  { id: 'ode', name: 'Ode to Joy', root: 2, bpm: 112, scale: 'Major', pen: 'Piano', palette: 'Peach', pattern: '3-3-4-5- 5-4-3-2- 1-1-2-3- 3--22---' },
  { id: 'jingle', name: 'Jingle Bells', root: 7, bpm: 156, scale: 'Major', pen: 'Bells', palette: 'Sky', pattern: '3-3-3--- 3-3-3--- 3-5-1--2 3-------' },
  { id: 'lantern', name: 'Lantern Trail', root: 5, bpm: 104, scale: 'Major', pen: 'Kalimba', palette: 'Forest', pattern: '1--35-2- 3---6-5- 2--35-6- 3---2---' },
  { id: 'kite', name: 'Kite Race', root: 0, bpm: 144, scale: 'Major', pen: 'Marimba', palette: 'Lagoon', pattern: '5-13-5-- 6-24-6-- 5-13-5-8 7--5-3--' },
  { id: 'violet', name: 'Violet Hour', root: 3, bpm: 88, scale: 'Major', pen: 'Guitar', palette: 'Twilight', pattern: '3---5--6 2-----3- 4---6--8 5-------' },
];

export function songToStrokes(song: SongPreset): LnStroke[] {
  const slots = song.pattern.replace(/\s+/g, '');
  const strokes: LnStroke[] = [];
  for (let col = 0; col < slots.length && col < COLUMNS; col++) {
    const ch = slots[col];
    if (ch === '-') continue;
    const degree = ch === '0' ? -3 : Number(ch) - 1;
    const row = Math.max(0, Math.min(ROWS - 1, degree + 7));
    const cx = (col + 0.5) / COLUMNS;
    const cy = 1 - (row + 0.5) / ROWS;
    const rX = 0.02;
    const rY = 0.012;
    const pts: Pt[] = [];
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      pts.push({ x: cx + Math.cos(a) * rX, y: cy + Math.sin(a) * rY });
    }
    strokes.push({ points: pts, pen: song.pen, width: 3 });
  }
  return strokes;
}

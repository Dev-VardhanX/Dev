export type GradeLabel = 'Grade A' | 'Grade URS' | 'REJECT';

export type DefectName =
  | 'Rotten'
  | 'Sprouted'
  | 'Cut/Crack'
  | 'Skin Damage'
  | 'Sunburned'
  | 'Misshapen';

export const DEFECT_CLASSES: readonly DefectName[] = [
  'Rotten',
  'Sprouted',
  'Cut/Crack',
  'Skin Damage',
  'Sunburned',
  'Misshapen',
] as const;

export const REJECT_DEFECTS: readonly DefectName[] = [
  'Rotten',
  'Cut/Crack',
  'Sprouted',
] as const;

export const ALLOWED_MINOR_DEFECTS: readonly DefectName[] = [
  'Skin Damage',
  'Sunburned',
  'Misshapen',
] as const;

export const COIN_DIAMETER_MM = 27.0;
export const DEFAULT_GRADE_A_MIN_MM = 45.0;
export const DEFAULT_GRADE_A_MAX_MM = 65.0;
export const DEFAULT_URS_MIN_MM = 0.0; // TODO in backend/services/grading_service.py
export const DEFAULT_URS_MAX_MM = 1000.0; // TODO in backend/services/grading_service.py
export const DEFAULT_DEFECT_THRESHOLD = 0.50;
export const ONION_MIN_CONFIDENCE = 0.50;
export const CROP_PADDING_PX = 10;

export interface GradingConfig {
  gradeAMinMm: number;
  gradeAMaxMm: number;
  ursMinMm: number;
  ursMaxMm: number;
  defectThreshold: number;
}

export const BACKEND_DEFAULT_GRADING: GradingConfig = {
  gradeAMinMm: DEFAULT_GRADE_A_MIN_MM,
  gradeAMaxMm: DEFAULT_GRADE_A_MAX_MM,
  ursMinMm: DEFAULT_URS_MIN_MM,
  ursMaxMm: DEFAULT_URS_MAX_MM,
  defectThreshold: DEFAULT_DEFECT_THRESHOLD,
};

export type DefectProbabilities = Record<DefectName, number>;

export interface VerifiedOnion {
  id: number;
  detectionConfidence: number;
  diameterMm: number;
  widthMm: number;
  heightMm: number;
  maxPair: [[number, number], [number, number]];
  bbox: [number, number, number, number];
  cropBox: [number, number, number, number];
  polygon: [number, number][];
  probabilities: DefectProbabilities;
  cropImage?: string;
}

export interface VerifiedSample {
  id: string;
  label: string;
  shortTitle: string;
  batchCode: string;
  location: string;
  note: string;
  image: string;
  width: number;
  height: number;
  coin: {
    confidence: number;
    bbox: [number, number, number, number];
    widthPx: number;
    heightPx: number;
    diameterPx: number;
    mmPerPixel: number;
    polygon: [number, number][];
  };
  onions: VerifiedOnion[];
}

export interface GradedOnionResult {
  onion: VerifiedOnion;
  classification: 'No Defect' | 'Defective';
  defects: { name: DefectName; confidence: number }[];
  grade: GradeLabel;
  reason: string;
}

export interface BatchSummary {
  totalOnions: number;
  gradeCounts: Record<GradeLabel, number>;
  gradePercentages: Record<GradeLabel, number>;
  defectSummary: Record<DefectName, number>;
  finalGrade: GradeLabel;
  avgDiameterMm: number;
  avgWidthMm: number;
  avgHeightMm: number;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeCoinCalibration(widthPx: number, heightPx: number): {
  coinDiameterPx: number;
  mmPerPixel: number;
} {
  const coinDiameterPx = (widthPx + heightPx) / 2;
  if (coinDiameterPx <= 0) {
    throw new Error('Invalid coin measurement.');
  }
  return {
    coinDiameterPx: round2(coinDiameterPx),
    mmPerPixel: Math.round((COIN_DIAMETER_MM / coinDiameterPx) * 10000) / 10000,
  };
}

/**
 * Exact TypeScript port of backend/services/grading_service.py -> grade_onion()
 * Priority: 1. REJECT -> 2. Grade A -> 3. Grade URS
 */
export function gradeOnion(
  diameterMm: number,
  probabilities: Partial<DefectProbabilities>,
  config: GradingConfig = BACKEND_DEFAULT_GRADING,
): { grade: GradeLabel; reason: string } {
  const t = config.defectThreshold;
  const rotten = (probabilities['Rotten'] ?? 0) >= t;
  const cutCrack = (probabilities['Cut/Crack'] ?? 0) >= t;
  const sprouted = (probabilities['Sprouted'] ?? 0) >= t;
  const skinDamage = (probabilities['Skin Damage'] ?? 0) >= t;
  const sunburned = (probabilities['Sunburned'] ?? 0) >= t;
  const misshapen = (probabilities['Misshapen'] ?? 0) >= t;

  if (rotten) return { grade: 'REJECT', reason: 'Rotten' };
  if (cutCrack) return { grade: 'REJECT', reason: 'Cut/Crack' };
  if (sprouted) return { grade: 'REJECT', reason: 'Sprouted' };

  if (!(config.ursMinMm <= diameterMm && diameterMm <= config.ursMaxMm)) {
    return { grade: 'REJECT', reason: 'Size outside acceptable range' };
  }

  const gradeASize = config.gradeAMinMm <= diameterMm && diameterMm <= config.gradeAMaxMm;
  const allDefectsClear = !(
    rotten || cutCrack || sprouted || skinDamage || sunburned || misshapen
  );

  if (gradeASize && allDefectsClear) {
    return { grade: 'Grade A', reason: 'Meets all Grade A requirements' };
  }

  if (config.ursMinMm <= diameterMm && diameterMm <= config.ursMaxMm) {
    return {
      grade: 'Grade URS',
      reason: 'Does not meet Grade A but has only allowed defects',
    };
  }

  return { grade: 'REJECT', reason: 'Does not meet Grade A or Grade URS requirements' };
}

export function evaluateOnion(
  onion: VerifiedOnion,
  config: GradingConfig = BACKEND_DEFAULT_GRADING,
): GradedOnionResult {
  const defects: { name: DefectName; confidence: number }[] = [];
  for (const name of DEFECT_CLASSES) {
    const conf = onion.probabilities[name] ?? 0;
    if (conf >= config.defectThreshold) {
      defects.push({ name, confidence: conf });
    }
  }
  const { grade, reason } = gradeOnion(onion.diameterMm, onion.probabilities, config);
  return {
    onion,
    classification: defects.length === 0 ? 'No Defect' : 'Defective',
    defects,
    grade,
    reason,
  };
}

/**
 * Exact TypeScript port of backend/services/grading_service.py -> summarize_batch()
 * plus backend/main.py final_grade rule.
 */
export function summarizeBatch(
  results: GradedOnionResult[],
  threshold: number = DEFAULT_DEFECT_THRESHOLD,
): BatchSummary {
  const total = results.length;
  const gradeCounts: Record<GradeLabel, number> = {
    'Grade A': 0,
    'Grade URS': 0,
    REJECT: 0,
  };
  const defectSummary: Record<DefectName, number> = {
    Rotten: 0,
    'Cut/Crack': 0,
    Sprouted: 0,
    'Skin Damage': 0,
    Sunburned: 0,
    Misshapen: 0,
  };

  let sumD = 0;
  let sumW = 0;
  let sumH = 0;

  for (const r of results) {
    gradeCounts[r.grade] += 1;
    sumD += r.onion.diameterMm;
    sumW += r.onion.widthMm;
    sumH += r.onion.heightMm;
    for (const d of DEFECT_CLASSES) {
      if ((r.onion.probabilities[d] ?? 0) >= threshold) {
        defectSummary[d] += 1;
      }
    }
  }

  const gradePercentages: Record<GradeLabel, number> =
    total > 0
      ? {
          'Grade A': round2((gradeCounts['Grade A'] / total) * 100),
          'Grade URS': round2((gradeCounts['Grade URS'] / total) * 100),
          REJECT: round2((gradeCounts.REJECT / total) * 100),
        }
      : { 'Grade A': 0, 'Grade URS': 0, REJECT: 0 };

  // Exact rule from backend/main.py lines 1138-1150
  const finalGrade: GradeLabel =
    gradeCounts['Grade A'] > 0
      ? 'Grade A'
      : gradeCounts['Grade URS'] > 0
        ? 'Grade URS'
        : 'REJECT';

  return {
    totalOnions: total,
    gradeCounts,
    gradePercentages,
    defectSummary,
    finalGrade,
    avgDiameterMm: total > 0 ? round2(sumD / total) : 0,
    avgWidthMm: total > 0 ? round2(sumW / total) : 0,
    avgHeightMm: total > 0 ? round2(sumH / total) : 0,
  };
}

export type FilterState = 'NEUTRAL' | 'INCLUDE' | 'EXCLUDE';

export interface HistoryRecord {
  id: number;
  batchCode: string;
  createdAt: string;
  sampleId: string;
  finalGrade: GradeLabel;
  totalOnions: number;
  gradeA: number;
  gradeUrs: number;
  rejected: number;
  defects: Record<DefectName, number>;
  thumb: string;
  location: string;
}

export function cycleFilterState(current: FilterState): FilterState {
  if (current === 'NEUTRAL') return 'INCLUDE';
  if (current === 'INCLUDE') return 'EXCLUDE';
  return 'NEUTRAL';
}

export function filterHistoryRecords(
  records: HistoryRecord[],
  query: string,
  filters: Record<GradeLabel, FilterState>,
): HistoryRecord[] {
  const q = query.trim().toLowerCase();
  const includes = (Object.entries(filters) as [GradeLabel, FilterState][])
    .filter(([, s]) => s === 'INCLUDE')
    .map(([g]) => g);
  const excludes = (Object.entries(filters) as [GradeLabel, FilterState][])
    .filter(([, s]) => s === 'EXCLUDE')
    .map(([g]) => g);

  return records.filter((rec) => {
    if (q) {
      const hay = `#${rec.id} ${rec.batchCode} ${rec.location} ${rec.finalGrade}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    const counts: Record<GradeLabel, number> = {
      'Grade A': rec.gradeA,
      'Grade URS': rec.gradeUrs,
      REJECT: rec.rejected,
    };
    if (includes.length > 0 && !includes.some((g) => counts[g] > 0)) {
      return false;
    }
    if (excludes.some((g) => counts[g] > 0)) {
      return false;
    }
    return true;
  });
}

export function aggregateStats(records: HistoryRecord[]) {
  const totalInspections = records.length;
  const totalOnions = records.reduce((s, r) => s + r.totalOnions, 0);
  const gradeA = records.reduce((s, r) => s + r.gradeA, 0);
  const gradeUrs = records.reduce((s, r) => s + r.gradeUrs, 0);
  const rejected = records.reduce((s, r) => s + r.rejected, 0);
  const defects: Record<DefectName, number> = {
    Rotten: 0,
    Sprouted: 0,
    'Cut/Crack': 0,
    'Skin Damage': 0,
    Sunburned: 0,
    Misshapen: 0,
  };
  for (const r of records) {
    for (const d of DEFECT_CLASSES) {
      defects[d] += r.defects[d] ?? 0;
    }
  }
  const totalDefects = DEFECT_CLASSES.reduce((s, d) => s + defects[d], 0);
  return {
    totalInspections,
    totalOnions,
    gradeA,
    gradeUrs,
    rejected,
    defects,
    totalDefects,
  };
}

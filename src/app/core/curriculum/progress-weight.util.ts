export type DifficultyTier = 'BASIC' | 'INTERMEDIATE' | 'ADVANCED' | 'SEMI_FINAL';
export type SkillGrade = 'BASIC' | 'INTERMEDIATE' | 'ADVANCED' | 'ARCHITECT';
export type ClearanceQuality = 'FLAWLESS' | 'STANDARD' | 'UNVERIFIED_BASELINE';

export const TIER_WEIGHTS: Record<DifficultyTier, number> = {
  BASIC: 1, INTERMEDIATE: 2, ADVANCED: 3, SEMI_FINAL: 5,
};

export interface WeightedProgress {
  percent: number;
  clearedWeight: number;
  totalWeight: number;
  clearedSections: number;
  totalSections: number;
  clearedSemiFinals: number;
  totalSemiFinals: number;
}

export function weightForTier(tier: DifficultyTier | string | null | undefined): number {
  const normalized = String(tier || 'BASIC').toUpperCase();
  return TIER_WEIGHTS[normalized as DifficultyTier] || TIER_WEIGHTS.BASIC;
}

export function calculateWeightedProgress(items: ReadonlyArray<{ difficultyTier?: string | null; cleared: boolean }>): WeightedProgress {
  const totalWeight = items.reduce((sum, item) => sum + weightForTier(item.difficultyTier), 0);
  const clearedWeight = items.reduce((sum, item) => sum + (item.cleared ? weightForTier(item.difficultyTier) : 0), 0);
  const totalSemiFinals = items.filter(item => String(item.difficultyTier).toUpperCase() === 'SEMI_FINAL').length;
  const clearedSemiFinals = items.filter(item => String(item.difficultyTier).toUpperCase() === 'SEMI_FINAL' && item.cleared).length;
  return {
    percent: totalWeight ? Math.round((clearedWeight / totalWeight) * 100) : 0,
    clearedWeight, totalWeight,
    clearedSections: items.filter(item => item.cleared).length,
    totalSections: items.length,
    clearedSemiFinals, totalSemiFinals,
  };
}

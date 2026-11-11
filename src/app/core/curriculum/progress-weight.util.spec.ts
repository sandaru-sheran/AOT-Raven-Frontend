import { calculateWeightedProgress, weightForTier } from './progress-weight.util';

describe('weighted curriculum progress', () => {
  it('uses the required tier weights', () => {
    expect(weightForTier('BASIC')).toBe(1);
    expect(weightForTier('INTERMEDIATE')).toBe(2);
    expect(weightForTier('ADVANCED')).toBe(3);
    expect(weightForTier('SEMI_FINAL')).toBe(5);
  });

  it('calculates weighted and section progress independently', () => {
    const result = calculateWeightedProgress([
      { difficultyTier: 'BASIC', cleared: true },
      { difficultyTier: 'ADVANCED', cleared: false },
      { difficultyTier: 'SEMI_FINAL', cleared: true },
    ]);
    expect(result).toEqual({
      percent: 67,
      clearedWeight: 6,
      totalWeight: 9,
      clearedSections: 2,
      totalSections: 3,
      clearedSemiFinals: 1,
      totalSemiFinals: 1,
    });
  });
});

export interface DifficultyProfile {
  phase: 'easy' | 'ramping' | 'hard';
  pressureScale: number;
  hpMult: number;
  hazardIntervalMult: number;
  hazardsEnabled: boolean;
}

export function getDifficultyProfile(activeSessionSeconds: number): DifficultyProfile {
  const EASY_END = 600; // 10 minutes
  const HARD_START = 900; // 15 minutes

  if (activeSessionSeconds < EASY_END) {
    return {
      phase: 'easy',
      pressureScale: 0,
      hpMult: 0.85,
      hazardIntervalMult: 1.8,
      hazardsEnabled: false,
    };
  }

  const t = Math.min(1, (activeSessionSeconds - EASY_END) / (HARD_START - EASY_END));
  return {
    phase: t < 1 ? 'ramping' : 'hard',
    pressureScale: t,
    hpMult: 0.85 + t * 1.0,
    hazardIntervalMult: 1.8 - t * 0.95,
    hazardsEnabled: true,
  };
}

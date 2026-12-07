export interface RiftGameRecord {
  gameId: 'timberfall' | 'every-last-grain' | 'tide-and-salvage' | 'hexabastion' | 'deep-vein';
  title: string;
  scoreLabel: string;
  scoreValue: number;
  bestMilestone: number;
  bestRunSec: number | null;
  badges: string[];
  updatedAt: string;
}

export const RIFT_TELEMETRY_KEY = 'rift_studio_telemetry_v1';

export function publishRiftTelemetry(record: RiftGameRecord) {
  try {
    const raw = window.localStorage.getItem(RIFT_TELEMETRY_KEY);
    const map: Record<string, RiftGameRecord> = raw ? JSON.parse(raw) : {};
    const prev = map[record.gameId];
    const badges = Array.from(new Set([...(prev?.badges ?? []), ...record.badges]));
    const bestRunSec =
      record.bestRunSec !== null && prev?.bestRunSec !== undefined && prev.bestRunSec !== null
        ? Math.min(prev.bestRunSec, record.bestRunSec)
        : (record.bestRunSec ?? prev?.bestRunSec ?? null);

    map[record.gameId] = {
      ...record,
      scoreValue: Math.max(prev?.scoreValue ?? 0, record.scoreValue),
      bestMilestone: Math.max(prev?.bestMilestone ?? 0, record.bestMilestone),
      bestRunSec,
      badges,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(RIFT_TELEMETRY_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

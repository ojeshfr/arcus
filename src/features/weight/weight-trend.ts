export type WeightLog = { date: string; weight: number; unit: "kg" | "lbs"; notes?: string | null };
export type WeightTrendPoint = { date: string; weightKg: number; average7dKg: number | null };
const KG_PER_LB = 0.45359237;

function isValidCalendarDate(date: string): boolean {
  if (typeof date !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(0);
  parsed.setUTCFullYear(year, month - 1, day);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function weightInKg(log: WeightLog): number { return log.unit === "lbs" ? log.weight * KG_PER_LB : log.weight; }

function trailingAverage7d(byDate: Map<string, number>, endDay: Date, cursor: Date, minDate?: string): number | null {
  cursor.setTime(endDay.getTime());
  cursor.setUTCDate(cursor.getUTCDate() - 6);
  let sum = 0;
  let count = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    const key = cursor.toISOString().slice(0, 10);
    if (minDate === undefined || key >= minDate) {
      const value = byDate.get(key);
      if (value !== undefined) {
        sum += value;
        count += 1;
      }
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count ? sum / count : null;
}

export function buildWeightTrend(logs: WeightLog[], days = 90): { points: WeightTrendPoint[]; latestKg: number | null; average7dKg: number | null; delta30dKg: number | null } {
  const sorted = [...logs].filter((log) => isValidCalendarDate(log.date) && Number.isFinite(log.weight) && log.weight > 0).sort((a, b) => a.date.localeCompare(b.date));
  if (!sorted.length) return { points: [], latestKg: null, average7dKg: null, delta30dKg: null };
  const byDate = new Map<string, number>();
  for (const log of sorted) byDate.set(log.date, weightInKg(log));
  const today = new Date(`${sorted[sorted.length - 1].date}T00:00:00.000Z`);
  const first = new Date(`${sorted[0].date}T00:00:00.000Z`);
  const since = new Date(today); since.setUTCDate(since.getUTCDate() - Math.max(0, days - 1));
  const start = first > since ? first : since;
  const cursor = new Date(0);
  const points: WeightTrendPoint[] = [];
  for (const day = new Date(start); day <= today; day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10);
    points.push({ date, weightKg: byDate.get(date) ?? Number.NaN, average7dKg: trailingAverage7d(byDate, day, cursor) });
  }
  const latest = sorted[sorted.length - 1];
  const cutoff = new Date(`${latest.date}T00:00:00.000Z`); cutoff.setUTCDate(cutoff.getUTCDate() - 30);
  const cutoffDate = cutoff.toISOString().slice(0, 10);
  let baseline: WeightLog | undefined;
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    if (sorted[i].date <= cutoffDate) {
      baseline = sorted[i];
      break;
    }
  }
  const recentCutoff = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 6)).toISOString().slice(0, 10);
  return { points, latestKg: weightInKg(latest), average7dKg: trailingAverage7d(byDate, today, cursor, recentCutoff), delta30dKg: baseline ? weightInKg(latest) - weightInKg(baseline) : null };
}

import { calculateWorkoutTotals, type WorkoutRecord } from "../workouts/model.ts";
import { estimateOneRepMax, getCompletedSets } from "./engine.ts";
import { parsePrDate } from "./pr-date.ts";

export type Readiness = "low" | "steady" | "ready";

const READINESS_WINDOW_MS = 14 * 86400000;

function getQualifiedWorkouts(workouts: WorkoutRecord[], now: number) {
  if (!Number.isFinite(now)) return [];
  const eligible: Array<{ workout: WorkoutRecord; completedAtMs: number }> = [];
  for (const workout of workouts) {
    if (workout.status !== "completed" || !workout.completedAt) continue;
    const completedAtMs = parsePrDate(workout.completedAt);
    if (completedAtMs === null || !Number.isFinite(completedAtMs) || completedAtMs > now) continue;
    eligible.push({ workout, completedAtMs });
  }
  eligible.sort((a, b) => b.completedAtMs - a.completedAtMs);
  const seenIds = new Set<string>();
  const distinct: typeof eligible = [];
  for (const entry of eligible) {
    const id = typeof entry.workout.id === "string" ? entry.workout.id.trim() : "";
    if (id) {
      if (seenIds.has(id)) continue;
      seenIds.add(id);
    }
    distinct.push(entry);
  }
  return distinct;
}

export function getReadinessScore(workouts: WorkoutRecord[], energy: number | null = null, now: number = Date.now()) {
  const recent = getQualifiedWorkouts(workouts, now).filter((entry) => entry.completedAtMs >= now - READINESS_WINDOW_MS);
  const frequency = Math.min(40, recent.length * 10);
  const consistency = recent.length >= 2 ? 30 : recent.length === 1 ? 18 : 0;
  const latest = recent[0]?.workout;
  const effort = latest ? Math.min(20, Math.round(calculateWorkoutTotals(latest).sets / 2)) : 0;
  const checkIn = energy !== null && Number.isFinite(energy) ? Math.min(10, Math.max(0, energy)) : 0;
  return Math.min(100, frequency + consistency + effort + checkIn);
}

export function getReadinessLabel(score: number): Readiness {
  return score >= 70 ? "ready" : score >= 40 ? "steady" : "low";
}

export function findPlateauSignals(workouts: WorkoutRecord[], now: number = Date.now()) {
  const byExercise = new Map<string, { name: string; estimates: number[] }>();
  for (const { workout } of getQualifiedWorkouts(workouts, now).slice(0, 8)) {
    const sessionByExercise = new Map<string, { name: string; estimate: number }>();
    for (const exercise of workout.exercises) {
      const estimates = getCompletedSets(exercise)
        .map((set) => estimateOneRepMax(set.weight ?? 0, set.reps ?? 0))
        .filter((value) => Number.isFinite(value) && value > 0);
      if (!estimates.length) continue;
      const maxEstimate = Math.max(...estimates);
      const existing = sessionByExercise.get(exercise.exerciseId);
      if (existing) {
        if (maxEstimate > existing.estimate) existing.estimate = maxEstimate;
      } else {
        sessionByExercise.set(exercise.exerciseId, { name: exercise.name, estimate: maxEstimate });
      }
    }
    for (const [exerciseId, sessionExercise] of sessionByExercise) {
      const current = byExercise.get(exerciseId) ?? { name: sessionExercise.name, estimates: [] };
      current.estimates.push(sessionExercise.estimate);
      byExercise.set(exerciseId, current);
    }
  }
  return [...byExercise.values()].map((item) => {
    const first = item.estimates[item.estimates.length - 1] ?? 0;
    const latest = item.estimates[0] ?? 0;
    const rawChange = first ? ((latest - first) / first) * 100 : 0;
    const change = Math.sign(rawChange) * Math.round(Math.abs(rawChange)) || 0;
    return { ...item, change, plateau: item.estimates.length >= 3 && Math.abs(change) < 2 };
  }).filter((item) => item.plateau).slice(0, 3);
}

import { estimateOneRepMax, getCompletedSets, type OneRepMaxMethod } from "./engine.ts";
import type { WorkoutRecord } from "../workouts/model.ts";
import { comparePrDates, parsePrDate } from "./pr-date.ts";

export type StrengthMetric = "estimated_1rm" | "top_weight";
export type ExerciseTrendPoint = { id: string; date: string; name: string; value: number };

export function strengthExerciseOptions(workouts: WorkoutRecord[]) {
  const options = new Map<string, { name: string; date: string; workoutId: string }>();
  for (const workout of workouts) {
    if (workout.status !== "completed" || !workout.completedAt || parsePrDate(workout.completedAt) === null) continue;
    for (const exercise of workout.exercises) {
      const current = options.get(exercise.exerciseId);
      if (current && (comparePrDates(workout.completedAt, current.date) || workout.id.localeCompare(current.workoutId)) <= 0) continue;
      if (getCompletedSets(exercise).some(set => Number.isFinite(set.weight) && Number.isInteger(set.reps))) {
        options.set(exercise.exerciseId, { name: exercise.name, date: workout.completedAt, workoutId: workout.id });
      }
    }
  }
  return [...options]
    .map(([id, option]) => ({ id, name: option.name }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

/** One best working set per completed session, in time order; storage stays in kg. */
export function buildExerciseTrend(workouts: WorkoutRecord[], exerciseId: string, metric: StrengthMetric = "estimated_1rm", method: OneRepMaxMethod = "epley", limit = 30): ExerciseTrendPoint[] {
  const points: ExerciseTrendPoint[] = [];
  for (const workout of workouts) {
    if (workout.status !== "completed" || !workout.completedAt || parsePrDate(workout.completedAt) === null) continue;
    let best = 0;
    for (const exercise of workout.exercises.filter(item => item.exerciseId === exerciseId)) {
      for (const set of getCompletedSets(exercise)) {
        if (!Number.isFinite(set.weight) || !Number.isInteger(set.reps)) continue;
        const value = metric === "top_weight" ? set.weight! : estimateOneRepMax(set.weight!, set.reps!, method);
        best = Math.max(best, value);
      }
    }
    if (best > 0) points.push({ id: workout.id, date: workout.completedAt, name: workout.name, value: best });
  }
  return points.sort((a, b) => comparePrDates(a.date, b.date) || a.id.localeCompare(b.id)).slice(-Math.max(1, Math.min(100, Math.trunc(limit) || 30)));
}

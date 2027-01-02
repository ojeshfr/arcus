import type { WorkoutRecord } from "./model.ts";
import { dateKey } from "../training/logic.ts";

export type WorkoutHistoryFilters = {
  query: string;
  exerciseId: string;
  muscle: string;
  fromDate: string;
  toDate: string;
};

function normalizeMuscle(muscle: string): string {
  return muscle.trim().toLocaleLowerCase();
}

function isTitleCase(label: string): boolean {
  const titleCased = label
    .toLocaleLowerCase()
    .replace(/(^|[\s/(-])([^\s/(-])/g, (_match: string, prefix: string, char: string) => `${prefix}${char.toLocaleUpperCase()}`);
  return label === titleCased;
}

export function getMuscleOptions(workouts: readonly WorkoutRecord[]): string[] {
  const labelsByKey = new Map<string, string>();
  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      const trimmed = exercise.muscle.trim();
      if (!trimmed) continue;
      const key = normalizeMuscle(trimmed);
      const existing = labelsByKey.get(key);
      if (existing === undefined || (!isTitleCase(existing) && isTitleCase(trimmed))) {
        labelsByKey.set(key, trimmed);
      }
    }
  }
  return [...labelsByKey.values()].sort();
}

export function filterWorkoutHistory(workouts: WorkoutRecord[], filters: WorkoutHistoryFilters): WorkoutRecord[] {
  const query = filters.query.trim().normalize("NFC").toLocaleLowerCase().normalize("NFC");
  const muscle = normalizeMuscle(filters.muscle);
  return workouts.filter(workout => {
    const timestamp = new Date(workout.completedAt ?? workout.startedAt);
    if ((filters.fromDate || filters.toDate) && !Number.isFinite(timestamp.getTime())) return false;
    // The date inputs represent the user's calendar day, not the UTC day in storage.
    const day = dateKey(timestamp);
    const text = `${workout.name} ${workout.notes} ${workout.exercises.map(exercise => exercise.name).join(" ")}`.normalize("NFC").toLocaleLowerCase().normalize("NFC");
    return (!query || text.includes(query))
      && (!filters.exerciseId || workout.exercises.some(exercise => exercise.exerciseId === filters.exerciseId))
      && (!muscle || workout.exercises.some(exercise => normalizeMuscle(exercise.muscle) === muscle))
      && (!filters.fromDate || day >= filters.fromDate)
      && (!filters.toDate || day <= filters.toDate);
  });
}

import type { WorkoutRecord } from "@/features/workouts/model";
import { serializeCsv } from "../csv.ts";

export const HEVY_STRONG_HEADERS = ["Date", "Workout Name", "Duration", "Exercise Name", "Set Order", "Weight", "Reps", "Distance", "Seconds", "Notes", "Workout Notes", "RPE"];

const MAX_DATE_MS = 8_640_000_000_000_000;

function formatDuration(startedAt: string, completedAt?: string | null): string {
  const startedMs = Date.parse(startedAt);
  const completedMs = Date.parse(completedAt ?? startedAt);
  if (!Number.isFinite(startedMs) || !Number.isFinite(completedMs)) return "";
  const maxSeconds = startedMs < 0
    ? Math.floor(MAX_DATE_MS / 1000) + Math.floor(-startedMs / 1000)
    : Math.floor((MAX_DATE_MS - startedMs) / 1000);
  const totalSeconds = Math.min(Math.max(0, Math.round((completedMs - startedMs) / 1000)), Math.max(0, maxSeconds));
  if (!Number.isSafeInteger(totalSeconds)) return "";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);
  return parts.join(" ");
}

export function exportHevyCsv(workouts: WorkoutRecord[]) {
  const rows = workouts.flatMap((workout) => workout.exercises.flatMap((exercise) => exercise.sets.filter((set) => set.completed).map((set, index) => ({ Date: workout.startedAt, "Workout Name": workout.name || "Workout", Duration: formatDuration(workout.startedAt, workout.completedAt), "Exercise Name": exercise.name, "Set Order": index + 1, Weight: set.weight ?? "", Reps: set.reps ?? "", Distance: "", Seconds: "", Notes: "", "Workout Notes": workout.notes || "", RPE: set.rpe ?? "" }))));
  return serializeCsv(HEVY_STRONG_HEADERS, rows);
}

import type { Exercise } from "@/features/exercises/catalog";
import { createWorkout, isCardioExercise, type LoggedSet, type WorkoutExercise, type WorkoutRecord } from "./model.ts";

export function workoutToTransferText(workout: WorkoutRecord) {
  const date = new Date(workout.completedAt ?? workout.startedAt).toLocaleDateString();
  const lines = [`ARCUS WORKOUT`, `Name: ${workout.name || "Workout"}`, `Date: ${date}`, ""];
  for (const exercise of workout.exercises) {
    lines.push(exercise.name);
    if (isCardioExercise(exercise)) {
      for (const set of exercise.sets.filter((item) => item.distanceKm != null || item.durationSeconds != null)) {
        const distance = set.distanceKm == null ? "?" : `${set.distanceKm} km`;
        const duration = set.durationSeconds == null ? "?" : `${set.durationSeconds} s`;
        const rpe = set.rpe == null ? "" : ` @ RPE ${set.rpe}`;
        lines.push(`Set ${set.index + 1}: Cardio ${distance} / ${duration}${rpe}`);
      }
      lines.push("");
      continue;
    }
    for (const set of exercise.sets.filter((item) => item.completed || item.weight !== null || item.reps !== null)) {
      const weight = set.weight === null ? "bodyweight" : `${set.weight} kg`;
      const reps = set.reps === null ? "?" : `${set.reps} reps`;
      const rpe = set.rpe === null ? "" : ` @ RPE ${set.rpe}`;
      lines.push(`Set ${set.index + 1}: ${weight} x ${reps}${rpe}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

export function workoutToTransferJson(workout: WorkoutRecord) {
  return JSON.stringify({ arcus: 1, workout }, null, 2);
}

function makeSet(index: number, weight: number | null, reps: number | null, rpe: number | null): LoggedSet {
  return { id: crypto.randomUUID(), index, weight, reps, rpe, completed: true, completedAt: new Date().toISOString() };
}

const CARDIO_NUMBER_PATTERN = String.raw`\d+(?:\.\d+)?(?:e[+-]?\d+)?`;
const CARDIO_ROW_PREFIX = /^set\s+\d+\s*:\s*cardio\b/i;
const CARDIO_SET_PATTERN = new RegExp(
  `^set\\s+\\d+\\s*:\\s*cardio\\s+(?:(${CARDIO_NUMBER_PATTERN})\\s*km|\\?)\\s*/\\s*(?:(${CARDIO_NUMBER_PATTERN})\\s*s|\\?)(?:\\s*@\\s*RPE\\s*(${CARDIO_NUMBER_PATTERN}))?$`,
  "i",
);

function parseCardioNumber(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || (value === 0 && /[1-9]/.test(raw.split(/e/i)[0]))) {
    throw new Error("Invalid cardio measurement.");
  }
  return value;
}

function parseCardioSet(line: string, index: number): LoggedSet {
  const match = line.match(CARDIO_SET_PATTERN);
  if (!match) throw new Error('Invalid cardio set. Use "Set 1: Cardio 2.5 km / 900 s".');
  const distanceKm = parseCardioNumber(match[1]);
  const durationSeconds = parseCardioNumber(match[2]);
  const rpe = parseCardioNumber(match[3]);
  if (distanceKm !== null && distanceKm > 10000) throw new Error("Use a distance from 0 to 10,000 km.");
  if (durationSeconds !== null && (!Number.isInteger(durationSeconds) || durationSeconds > 86400)) throw new Error("Use a time from 0 to 24 hours.");
  if (distanceKm === null && durationSeconds === null) throw new Error("Enter distance or time before logging this set.");
  if (rpe !== null && rpe > 10) throw new Error("Use an RPE from 0 to 10.");
  const completed = (distanceKm ?? 0) > 0 || (durationSeconds ?? 0) > 0;
  return { id: crypto.randomUUID(), index, weight: null, reps: null, distanceKm, durationSeconds, rpe, completed, completedAt: completed ? new Date().toISOString() : null };
}

export function parseWorkoutTransfer(input: string, catalog: Exercise[] = []): WorkoutRecord {
  const raw = input.trim();
  try {
    const parsed = JSON.parse(raw) as { workout?: WorkoutRecord } | WorkoutRecord;
    const source = "workout" in parsed && parsed.workout ? parsed.workout : parsed;
    if (source && "exercises" in source && Array.isArray(source.exercises)) {
      const workout = createWorkout();
      return { ...workout, ...source, id: crypto.randomUUID(), startedAt: workout.startedAt, status: "active", completedAt: null, restUntil: null, syncStatus: "pending", updatedAt: workout.updatedAt };
    }
  } catch { /* Try the readable text format below. */ }

  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const title = lines.find((line) => /^name\s*:/i.test(line))?.replace(/^name\s*:\s*/i, "").trim() || "Imported workout";
  const workout = createWorkout();
  const exercises: WorkoutExercise[] = [];
  let current: WorkoutExercise | null = null;
  for (const line of lines) {
    if (/^(arcus workout|name\s*:|date\s*:|workout\s*[-:])/i.test(line)) continue;
    if (CARDIO_ROW_PREFIX.test(line)) {
      if (!current) throw new Error("Cardio set is missing an exercise heading.");
      if (current.sets.some(set => set.distanceKm === undefined && set.durationSeconds === undefined)) throw new Error("Cannot mix cardio and strength sets in one exercise.");
      const cardioSet = parseCardioSet(line, current.sets.length);
      current.trackingType = "cardio";
      current.sets.push(cardioSet);
      continue;
    }
    const setMatch = line.match(/^(?:set\s*)?\d+\s*[:.)-]?\s*(?:(\d+(?:\.\d+)?)\s*kg|bodyweight|bw)?\s*(?:x|×|for)\s*(\d+)\s*(?:reps?)?(?:\s*@\s*(?:rpe\s*)?(\d+(?:\.\d+)?))?/i);
    if (setMatch && current) {
      if (current.trackingType === "cardio") throw new Error("Cannot mix strength and cardio sets in one exercise.");
      const index = current.sets.length;
      current.sets.push(makeSet(index, setMatch[1] ? Number(setMatch[1]) : null, Number(setMatch[2]), setMatch[3] ? Number(setMatch[3]) : null));
      continue;
    }
    const catalogMatch = catalog.find((item) => item.name.toLowerCase() === line.toLowerCase());
    current = { id: crypto.randomUUID(), exerciseId: catalogMatch?.id ?? `imported-${crypto.randomUUID()}`, name: line.replace(/\s*\(.*\)$/, ""), muscle: catalogMatch?.muscle ?? "Imported", equipment: catalogMatch?.equipment ?? "Unknown", restSeconds: catalogMatch?.restSeconds ?? 90, sets: [] };
    exercises.push(current);
  }
  if (!exercises.length || exercises.every((exercise) => !exercise.sets.length)) throw new Error("No exercises and sets were found. Paste an ARCUS export or a HEVY-style text workout.");
  return { ...workout, name: title, exercises, notes: "Imported from workout text", updatedAt: new Date().toISOString() };
}

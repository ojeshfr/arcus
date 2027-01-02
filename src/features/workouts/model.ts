/** Values persisted by the app. `drop` maps to the database enum `drop_set`. */
export type SetType = "working" | "warmup" | "drop" | "failure" | "assisted" | "paused" | "amrap";

export type LoggedSet = {
  id: string;
  index: number;
  weight: number | null;
  reps: number | null;
  rpe: number | null;
  rir?: number | null;
  distanceKm?: number | null;
  durationSeconds?: number | null;
  completed: boolean;
  completedAt: string | null;
  setType?: SetType;
  /** Optional prior-session values shown as hints when a routine is launched. */
  previousWeight?: number | null;
  previousReps?: number | null;
};

export type WorkoutExercise = {
  id: string;
  exerciseId: string;
  name: string;
  muscle: string;
  equipment: string;
  restSeconds: number;
  notes?: string;
  trackingType?: "strength" | "cardio";
  groupId?: string;
  suggestedChange?: number;
  targetRepMin?: number;
  targetRepMax?: number;
  targetRpe?: number;
  targetProgressionMethod?: "manual" | "double_progression" | "rpe" | "percentage";
  targetProgressionValue?: number | null;
  sets: LoggedSet[];
};

export type WorkoutMedia = {
  id: string;
  type: "image" | "video";
  name: string;
  mimeType: string;
  dataUrl: string;
};

export const MAX_WORKOUT_MEDIA = 3;
export const MAX_WORKOUT_MEDIA_DATA_LENGTH = 600_000;
export const MAX_WORKOUT_RECORD_BYTES = 900_000;
export const WORKOUT_MEDIA_MIME_TYPES = [
  "image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime",
] as const;

export type WorkoutRecord = {
  id: string;
  name: string;
  startedAt: string;
  completedAt: string | null;
  status: "active" | "completed";
  exercises: WorkoutExercise[];
  notes: string;
  location?: string;
  media?: WorkoutMedia[];
  tags?: string[];
  programId?: string;
  programDay?: string;
  restUntil: string | null;
  syncStatus?: "pending" | "synced" | "error";
  updatedAt: string;
  importSource?: "hevy" | "generic" | "apple-health";
  importBatchId?: string;
  sourceFingerprint?: string;
};

export function createWorkout(): WorkoutRecord {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), name: "Workout", startedAt: now, completedAt: null, status: "active", exercises: [], notes: "", restUntil: null, syncStatus: "pending", updatedAt: now };
}

export function isCardioExercise(exercise: Pick<WorkoutExercise, "trackingType" | "muscle">): boolean {
  return exercise.trackingType === "cardio" || (exercise.trackingType === undefined && exercise.muscle?.trim().toLowerCase() === "cardio");
}

export function isValidPositiveWeight(weight: unknown): weight is number {
  return typeof weight === "number" && Number.isFinite(weight) && weight > 0 && weight <= 2000;
}

export function isValidRepCount(reps: unknown): reps is number {
  return typeof reps === "number" && Number.isSafeInteger(reps) && reps >= 1 && reps <= 10000;
}

function addFinite(sum: number, delta: number): number {
  if (!Number.isFinite(delta)) return sum;
  const next = sum + delta;
  return Number.isFinite(next) ? next : sum;
}

export function calculateWorkoutTotals(workout: WorkoutRecord) {
  const sets = workout.exercises.flatMap((exercise) => exercise.sets).filter((set) => set.completed && set.setType !== "warmup");
  const strengthSets = workout.exercises.filter((exercise) => !isCardioExercise(exercise)).flatMap((exercise) => exercise.sets).filter((set) => set.completed && set.setType !== "warmup");
  return {
    sets: sets.length,
    reps: strengthSets.reduce((sum, set) => (isValidRepCount(set.reps) ? sum + set.reps : sum), 0),
    volume: strengthSets.reduce((sum, set) => (
      isValidPositiveWeight(set.weight) && isValidRepCount(set.reps)
        ? addFinite(sum, set.weight * set.reps)
        : sum
    ), 0),
    durationSeconds: (() => {
      if (typeof workout.completedAt !== "string" || typeof workout.startedAt !== "string") return 0;
      const deltaMs = Date.parse(workout.completedAt) - Date.parse(workout.startedAt);
      return Number.isFinite(deltaMs) ? Math.max(0, Math.round(deltaMs / 1000)) : 0;
    })(),
  };
}

import { workoutSchema } from "../import-export/restore-schema.ts";
import { MAX_WORKOUT_RECORD_BYTES, type WorkoutRecord } from "./model.ts";

export const ACTIVE_DRAFT_KEY = "arcus_active_workout_draft";
const LEGACY_ACTIVE_DRAFT_KEY = "arcus-active-workout-v1";
const MAX_DRAFT_AGE_MS = 18 * 60 * 60 * 1000;
type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStorage(): DraftStorage | undefined {
  try { return typeof window === "undefined" ? undefined : window.localStorage; }
  catch { return undefined; }
}

export function readActiveDraft(storage = browserStorage()): WorkoutRecord | null {
  if (!storage) return null;
  for (const key of [ACTIVE_DRAFT_KEY, LEGACY_ACTIVE_DRAFT_KEY]) {
    try {
      const text = storage.getItem(key);
      if (typeof text !== "string" || !text || text.length > MAX_WORKOUT_RECORD_BYTES + 100) continue;
      const snapshot = JSON.parse(text);
      if (
        !snapshot ||
        typeof snapshot !== "object" ||
        Array.isArray(snapshot) ||
        !Object.prototype.hasOwnProperty.call(snapshot, "version") ||
        snapshot.version !== 1 ||
        !Object.prototype.hasOwnProperty.call(snapshot, "workout")
      ) continue;
      const result = workoutSchema.safeParse(snapshot.workout);
      if (!result.success) continue;
      if (result.data.status !== "active") return null;
      const startedAt = Date.parse(result.data.startedAt);
      if (!Number.isFinite(startedAt) || Date.now() - startedAt > MAX_DRAFT_AGE_MS) {
        try { storage.removeItem(key); } catch { /* Optional emergency storage must not prevent fallback. */ }
        continue;
      }
      return result.data as WorkoutRecord;
    } catch { continue; }
  }
  return null;
}

export function writeActiveDraft(workout: WorkoutRecord, storage = browserStorage()): boolean {
  try {
    if (!storage || workout.status !== "active") return false;
    const text = JSON.stringify({ version: 1, workout });
    if (new TextEncoder().encode(text).length > MAX_WORKOUT_RECORD_BYTES + 100) return false;
    storage.setItem(ACTIVE_DRAFT_KEY, text);
    storage.removeItem(LEGACY_ACTIVE_DRAFT_KEY);
    return true;
  } catch { return false; } // IndexedDB remains available if localStorage is full.
}

export function clearActiveDraft(id: string, storage = browserStorage()): void {
  if (!storage) return;
  for (const key of [ACTIVE_DRAFT_KEY, LEGACY_ACTIVE_DRAFT_KEY]) {
    try {
      const text = storage.getItem(key);
      if (typeof text !== "string" || !text || text.length > MAX_WORKOUT_RECORD_BYTES + 100) continue;
      const snapshot = JSON.parse(text);
      if (
        !snapshot ||
        typeof snapshot !== "object" ||
        Array.isArray(snapshot) ||
        !Object.prototype.hasOwnProperty.call(snapshot, "version") ||
        snapshot.version !== 1 ||
        !Object.prototype.hasOwnProperty.call(snapshot, "workout")
      ) continue;
      const result = workoutSchema.safeParse(snapshot.workout);
      if (result.success && result.data.id === id) storage.removeItem(key);
    }
    catch { /* Optional emergency storage must not break a committed operation. */ }
  }
}

export function selectActiveDraft(active: WorkoutRecord | null, backup: WorkoutRecord | null, persistedBackup: WorkoutRecord | null): WorkoutRecord | null {
  if (!backup || persistedBackup?.status === "completed") return active;
  if (persistedBackup && Date.parse(persistedBackup.updatedAt) > Date.parse(backup.updatedAt)) return active;
  if (active && Date.parse(active.updatedAt) > Date.parse(backup.updatedAt)) return active;
  return backup;
}

import test from "node:test";
import assert from "node:assert/strict";
import { estimateOneRepMax, findPersonalRecords, recommendNextLoad } from "../src/features/analytics/engine.ts";

test("Epley estimate returns the tested load for one rep and estimates rep sets", () => {
  assert.equal(estimateOneRepMax(100, 1), 100);
  assert.equal(estimateOneRepMax(90, 10), 120);
  assert.equal(estimateOneRepMax(90, 13), 0);
});

test("PR history records improving estimated one rep maxes in date order", () => {
  const makeWorkout = (id, date, weight, reps) => ({
    id, name: id, startedAt: date, completedAt: date, status: "completed", notes: "", restUntil: null, updatedAt: date,
    exercises: [{ id: `row-${id}`, exerciseId: "squat", name: "Squat", muscle: "Quads", equipment: "Barbell", restSeconds: 120,
      sets: [{ id: `set-${id}`, index: 0, weight, reps, rpe: null, completed: true, completedAt: date }] }],
  });
  const records = findPersonalRecords([
    makeWorkout("later", "2026-09-02T10:00:00.000Z", 80, 8),
    makeWorkout("first", "2026-09-01T10:00:00.000Z", 80, 6),
  ]);
  assert.equal(records.length, 2);
  assert.equal(records[0].workoutId, "later");
  assert.ok(records[0].estimatedOneRepMax > records[1].estimatedOneRepMax);
});

test("double progression holds load until all sets meet the rep target", () => {
  const exercise = { id: "row", exerciseId: "press", name: "Press", muscle: "Chest", equipment: "Barbell", restSeconds: 90,
    sets: [
      { id: "a", index: 0, weight: 60, reps: 12, rpe: 8, completed: true },
      { id: "b", index: 1, weight: 60, reps: 12, rpe: 9, completed: true },
    ] };
  assert.equal(recommendNextLoad(exercise).load, 62.5);
  exercise.sets[1].reps = 10;
  assert.equal(recommendNextLoad(exercise).load, 60);
});

test("PR history orders timezone offsets by actual instant and keeps malformed dates last", () => {
  const workout = (id, date, weight, startedAt = date) => ({
    id, startedAt, completedAt: date, status: "completed", exercises: [{ exerciseId: "bench", name: "Bench", muscle: "Chest", sets: [{ weight, reps: 1, completed: true }] }],
  });
  const earlier = workout("earlier", "2026-12-01T10:00:00+05:30", 40);
  const later = workout("later", "2026-12-01T06:00:00Z", 50);
  const invalid = workout("invalid", "not-a-date", 60);
  assert.deepEqual(findPersonalRecords([later, invalid, earlier]).map(r => r.workoutId), ["later", "earlier", "invalid"]);
  const fallback = workout("fallback", null, 35, "2026-12-01T04:00:00Z");
  assert.deepEqual(findPersonalRecords([later, fallback, earlier]).map(r => r.workoutId), ["later", "earlier", "fallback"]);
});
test("malformed dates do not suppress the real Unix epoch or rollover-valid PR entries", () => {
  const workout = (id, completedAt, weight) => ({ id, startedAt: completedAt, completedAt, status: "completed", exercises: [{ exerciseId: "bench", name: "Bench", muscle: "Chest", sets: [{ weight, reps: 1, completed: true }] }] });
  const epoch = workout("epoch", "1970-01-01T00:00:00Z", 30);
  const leap = workout("leap", "2024-02-29T12:00:00Z", 45);
  const malformed = workout("malformed", "2026-02-29T00:00:00Z", 70);
  assert.deepEqual(findPersonalRecords([malformed, leap, epoch]).map(r => r.workoutId), ["leap", "epoch", "malformed"]);
  assert.deepEqual(findPersonalRecords([workout("bare", "1", 65), epoch]).map(r => r.workoutId), ["epoch", "bare"]);
});
import test from "node:test";
import assert from "node:assert/strict";
import { buildExerciseTrend, strengthExerciseOptions } from "../src/features/analytics/chart-data.ts";
import { buildWeeklyVolume } from "../src/features/analytics/engine.ts";

const set = (weight, reps, extra = {}) => ({ id: "set", index: 0, weight, reps, completed: true, completedAt: "2026-10-08T09:00:00Z", rpe: null, ...extra });
const exercise = (sets, extra = {}) => ({ id: "row", exerciseId: "bench", name: "Bench Press", muscle: "Chest", equipment: "Barbell", restSeconds: 90, sets, ...extra });
const workout = (id, date, exercises, extra = {}) => ({ id, name: id, startedAt: date, completedAt: date, status: "completed", exercises, notes: "", restUntil: null, updatedAt: date, ...extra });

test("exercise trend takes the strongest eligible set per session and sorts unsorted history", () => {
  const records = [
    workout("later", "2026-10-08T09:00:00Z", [exercise([set(100, 3)]), exercise([set(95, 6)])]),
    workout("earlier", "2026-10-01T09:00:00Z", [exercise([set(80, 8), set(85, 6)])]),
  ];
  const before = JSON.stringify(records);
  const points = buildExerciseTrend(records, "bench");
  assert.deepEqual(points.map(point => point.id), ["earlier", "later"]);
  assert.equal(points[0].value, 102);
  assert.equal(points[1].value, 114);
  assert.equal(JSON.stringify(records), before);
});

test("strength series excludes unfinished, warm-up, cardio, invalid and unrelated sets", () => {
  const records = [
    workout("valid", "2026-10-08T09:00:00Z", [exercise([set(80, 8), set(200, 1, { setType: "warmup" }), set(300, 1, { completed: false }), set(Infinity, 1), set(100, 1.5)]), exercise([set(999, 1)], { exerciseId: "squat" })]),
    workout("cardio", "2026-10-07T09:00:00Z", [exercise([set(999, 1)], { trackingType: "cardio" })]),
    workout("bad-date", "invalid", [exercise([set(999, 1)])]),
    workout("active", "2026-10-06T09:00:00Z", [exercise([set(999, 1)])], { status: "active" }),
    workout("bodyweight", "2026-10-05T09:00:00Z", [exercise([set(null, 8)])]),
  ];
  const points = buildExerciseTrend(records, "bench");
  assert.equal(points.length, 1);
  assert.equal(points[0].id, "valid");
  assert.ok(Math.abs(points[0].value - 101.3333333) < .0001);
});

test("formula changes recompute 1RM; top weight includes valid higher-rep work", () => {
  const records = [workout("session", "2026-10-08T09:00:00Z", [exercise([set(80, 8), set(90, 15)])])];
  const epley = buildExerciseTrend(records, "bench", "estimated_1rm", "epley")[0].value;
  const brzycki = buildExerciseTrend(records, "bench", "estimated_1rm", "brzycki")[0].value;
  assert.ok(epley > brzycki);
  assert.equal(buildExerciseTrend(records, "bench", "top_weight")[0].value, 90);
  assert.deepEqual(buildExerciseTrend([workout("high-reps", "2026-10-08T09:00:00Z", [exercise([set(90, 15)])])], "bench"), []);
});

test("large histories retain the latest thirty points and match by stable exercise ID", () => {
  const records = Array.from({ length: 45 }, (_, index) => workout(String(index), new Date(2026, 8, index + 1, 9).toISOString(), [exercise([set(80 + index, 1)], { name: index % 2 ? "Renamed lift" : "Bench Press" })]));
  const points = buildExerciseTrend(records.reverse(), "bench");
  assert.equal(points.length, 30);
  assert.equal(points[0].id, "15");
  assert.equal(points.at(-1).id, "44");
});

test("exercise choices deduplicate IDs and exclude movements without valid strength data", () => {
  const records = [workout("session", "2026-10-08T09:00:00Z", [exercise([set(80, 8)]), exercise([set(85, 3)]), exercise([set(1, 8)], { exerciseId: "bike", name: "Bike", muscle: "Cardio" }), exercise([set(null, 8)], { exerciseId: "pullup" })])];
  assert.deepEqual(strengthExerciseOptions(records), [{ id: "bench", name: "Bench Press" }]);
});

test("four calendar weeks preserve zero weeks and working volume while honoring week start", () => {
  const sunday = new Date(2026, 9, 4, 9).toISOString();
  const records = [workout("sunday", sunday, [exercise([set(80, 8), set(200, 1, { setType: "warmup" }), set(300, 1, { completed: false })]), exercise([set(999, 1)], { trackingType: "cardio" })])];
  const now = new Date(2026, 9, 8, 12);
  const mondayWeeks = buildWeeklyVolume(records, 4, now, "monday");
  const sundayWeeks = buildWeeklyVolume(records, 4, now, "sunday");
  assert.deepEqual(mondayWeeks.map(week => week.volume), [0, 0, 640, 0]);
  assert.deepEqual(sundayWeeks.map(week => week.volume), [0, 0, 0, 640]);
  assert.equal(mondayWeeks.reduce((sum, week) => sum + week.sessions, 0), 1);
});


test("strength options and trends reject bare and impossible calendar dates", () => {
  const malformed = ["1", "2026", "2026-02-29", "2026-02-29T10:00:00Z", "2026-04-31", "1900-02-29"];
  for (const date of malformed) {
    const list = [workout("bad", date, [exercise([set(100, 1)])])];
    assert.deepEqual(strengthExerciseOptions(list), [], date);
    assert.deepEqual(buildExerciseTrend(list, "bench"), [], date);
  }
});

test("strict chart dates retain valid epoch, leap day and equal-instant offset order", () => {
  const valid = [
    ["b", "2026-05-01T00:00:00Z"], ["a", "2026-05-01T02:00:00+02:00"],
    ["epoch", "1970-01-01T00:00:00Z"], ["pre", "1969-12-31T23:59:59Z"],
    ["leap", "2024-02-29T12:00:00Z"], ["earlier", "2026-05-01T01:00:00+02:00"]
  ];
  const rows = valid.map(([id,date])=>workout(id,date,[exercise([set(80,1)])]));
  const points = buildExerciseTrend(rows,"bench");
  assert.deepEqual(points.map(p=>p.id),["pre","epoch","leap","earlier","a","b"]);
  assert.deepEqual(points.map(p=>p.date),[valid[3][1],valid[2][1],valid[4][1],valid[5][1],valid[1][1],valid[0][1]]);
  assert.deepEqual(strengthExerciseOptions(rows),[{id:"bench",name:"Bench Press"}]);
});

test("exercise options use the latest eligible label independent of input order and sort colliding names deterministically", () => {
  const older = workout("older", "2026-10-01T09:00:00Z", [
    exercise([set(80, 8)], { exerciseId: "bench", name: "Flat Bench" }),
  ]);
  const middle = workout("middle", "2026-10-02T09:00:00Z", [
    exercise([set(60, 8)], { exerciseId: "ohp", name: "Overhead Press" }),
  ]);
  const newer = workout("newer", "2026-10-08T09:00:00Z", [
    exercise([set(85, 6)], { exerciseId: "bench", name: "Press - Bench" }),
  ]);
  const excludedNewer = workout("warmup-only", "2026-10-09T09:00:00Z", [
    exercise([set(100, 1, { setType: "warmup" })], { exerciseId: "bench", name: "Ignored Rename" }),
  ]);
  const expected = [
    { id: "ohp", name: "Overhead Press" },
    { id: "bench", name: "Press - Bench" },
  ];
  assert.deepEqual(strengthExerciseOptions([older, middle, newer, excludedNewer]), expected);
  assert.deepEqual(strengthExerciseOptions([excludedNewer, newer, middle, older]), expected);
  assert.deepEqual(buildExerciseTrend([older, newer], "bench").map(p => p.id), ["older", "newer"]);

  const eqA = workout("a", "2026-05-01T02:00:00+02:00", [exercise([set(80, 5)], { exerciseId: "row", name: "Old Row" })]);
  const eqB = workout("b", "2026-05-01T00:00:00Z", [exercise([set(80, 5)], { exerciseId: "row", name: "New Row" })]);
  assert.deepEqual(strengthExerciseOptions([eqA, eqB]), [{ id: "row", name: "New Row" }]);
  assert.deepEqual(strengthExerciseOptions([eqB, eqA]), [{ id: "row", name: "New Row" }]);

  const twinA = workout("t1", "2026-10-01T09:00:00Z", [exercise([set(50, 5)], { exerciseId: "curl-a", name: "Curl" })]);
  const twinB = workout("t2", "2026-10-02T09:00:00Z", [exercise([set(55, 5)], { exerciseId: "curl-b", name: "Curl" })]);
  const expectedTwins = [{ id: "curl-a", name: "Curl" }, { id: "curl-b", name: "Curl" }];
  assert.deepEqual(strengthExerciseOptions([twinA, twinB]), expectedTwins);
  assert.deepEqual(strengthExerciseOptions([twinB, twinA]), expectedTwins);
});

test("high-rep-only movements stay selectable for top weight while estimated 1RM stays empty", () => {
  const records = [workout("high-reps", "2026-10-08T09:00:00Z", [exercise([set(90, 15)])])];
  assert.deepEqual(strengthExerciseOptions(records), [{ id: "bench", name: "Bench Press" }]);
  assert.deepEqual(buildExerciseTrend(records, "bench", "estimated_1rm"), []);
  assert.equal(buildExerciseTrend(records, "bench", "top_weight")[0].value, 90);
});

import test from "node:test";
import assert from "node:assert/strict";
import { recommendNextLoad } from "../src/features/analytics/engine.ts";

const row = (...rpes) => ({ targetProgressionMethod: "rpe", targetProgressionValue: 8, targetRepMax: 12,
  sets: rpes.map((rpe, index) => ({id: String(index), index, weight: 100, reps: 12, rpe, completed: true})) });

test("RPE progression holds load when any working set lacks valid effort data", () => {
  for (const missing of [null, undefined, -1, 11, NaN, Infinity]) {
    const result = recommendNextLoad(row(6, missing));
    assert.equal(result.load, 100, String(missing));
    assert.match(result.reason, /RPE/i);
  }
});

test("full effort evidence keeps the existing RPE progression rule", () => {
  assert.equal(recommendNextLoad(row(6, 8)).load, 102.5);
  assert.equal(recommendNextLoad(row(7, 10)).load, 100);
  assert.equal(recommendNextLoad(row(0, 8)).load, 102.5);
  assert.equal(recommendNextLoad(row(0, 0)).load, 100);
  const exercise = row(6, 6); exercise.sets[1].reps = 11;
  assert.equal(recommendNextLoad(exercise).load, 100);
  const warmup = row(6); warmup.sets.push({weight: 20, reps: 12, completed: true, setType: "warmup", rpe: null});
  assert.equal(recommendNextLoad(warmup).load, 102.5);
  const double = row(null, null); double.targetProgressionMethod = "double_progression";
  assert.equal(recommendNextLoad(double).load, 102.5);
});

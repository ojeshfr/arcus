import test from "node:test";
import assert from "node:assert/strict";
import { createWorkout } from "../src/features/workouts/model.ts";
import { parseWorkoutTransfer, workoutToTransferJson } from "../src/features/workouts/transfer.ts";
import { readActiveDraft, writeActiveDraft } from "../src/features/workouts/draft-backup.ts";

function storage() {
  const items = new Map();
  return { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value), removeItem: key => items.delete(key) };
}
function exportFrom(startedAt) {
  return {...createWorkout(), startedAt, updatedAt:startedAt, completedAt:startedAt, status:"completed", name:"Synthetic session",
    notes:"Synthetic note", tags:["test"], exercises:[{id:"row",exerciseId:"bench",name:"Bench",muscle:"Chest",equipment:"Barbell",restSeconds:90,
      sets:[{id:"s1",index:0,weight:75.5,reps:8,rpe:8,completed:true,completedAt:startedAt}]}]};
}
test("historical JSON workout imports as a fresh recoverable active draft", () => {
  const source=exportFrom(new Date(Date.now()-48*60*60*1000).toISOString());
  const original=JSON.stringify(source);
  const before=Date.now(), draft=parseWorkoutTransfer(workoutToTransferJson(source)), after=Date.now();
  assert.notEqual(draft.id,source.id);
  const store=storage();
  assert.equal(writeActiveDraft(draft,store),true);
  assert.deepEqual(readActiveDraft(store),draft);
  assert.ok(Date.parse(draft.startedAt)>=before&&Date.parse(draft.startedAt)<=after);
  assert.equal(draft.updatedAt,draft.startedAt);
  assert.equal(draft.status,"active");
  assert.equal(draft.completedAt,null);
  assert.equal(draft.restUntil,null);
  assert.equal(draft.syncStatus,"pending");
  assert.equal(draft.notes,source.notes);
  assert.deepEqual(draft.exercises,source.exercises);
  assert.equal(JSON.stringify(source),original);
});
test("future-dated raw imported workout starts now rather than in the future", () => {
  const source=exportFrom(new Date(Date.now()+48*60*60*1000).toISOString());
  const before=Date.now(), draft=parseWorkoutTransfer(JSON.stringify(source));
  assert.ok(Date.parse(draft.startedAt)>=before&&Date.parse(draft.startedAt)<=Date.now());
  assert.notEqual(draft.id,source.id);
});
test("readable workout transfer still creates a fresh draft with the expected set", () => {
  const draft=parseWorkoutTransfer("ARCUS WORKOUT\nName: Synthetic bench\nBench\nSet 1: 70 kg x 5 reps @ RPE 8");
  assert.equal(draft.name,"Synthetic bench");
  assert.equal(draft.exercises[0].sets[0].weight,70);
  assert.equal(draft.exercises[0].sets[0].reps,5);
  assert.ok(Date.now()-Date.parse(draft.startedAt)<10000);
});

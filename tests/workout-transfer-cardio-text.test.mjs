import test from "node:test";
import assert from "node:assert/strict";
import { createWorkout } from "../src/features/workouts/model.ts";
import { parseWorkoutTransfer, workoutToTransferText } from "../src/features/workouts/transfer.ts";
import { workoutSchema } from "../src/features/import-export/restore-schema.ts";
const set=(index,extra={})=>({id:"s"+index,index,weight:null,reps:null,rpe:null,completed:true,completedAt:null,...extra});
const ex=(id,name,muscle,sets,extra={})=>({id,exerciseId:id,name,muscle,equipment:"Unknown",restSeconds:90,sets,...extra});
test("mixed readable transfer preserves cardio distance, seconds, RPE, null and zero",()=>{
 const workout={...createWorkout(),name:"Synthetic workout",exercises:[
   ex("bench","Bench","Chest",[set(0,{weight:70,reps:5,rpe:8})]),
   ex("row","Indoor row","Cardio",[set(0,{distanceKm:2.75,durationSeconds:900,rpe:7}),set(1,{distanceKm:null,durationSeconds:105}),set(2,{distanceKm:0.5,durationSeconds:null}),set(3,{distanceKm:0,durationSeconds:12}),set(4,{distanceKm:1e-7,durationSeconds:0})]),
 ]};
 const before=JSON.stringify(workout), text=workoutToTransferText(workout);
 assert.match(text,/Set 1: 70 kg x 5 reps @ RPE 8/);
 const imported=parseWorkoutTransfer(text);
 assert.equal(imported.exercises.length,2);
 assert.equal(imported.exercises[0].sets[0].weight,70);
 assert.equal(imported.exercises[1].trackingType,"cardio");
 assert.deepEqual(imported.exercises[1].sets.map(s=>[s.distanceKm,s.durationSeconds,s.rpe]),[[2.75,900,7],[null,105,null],[0.5,null,null],[0,12,null],[1e-7,0,null]]);
 assert.ok(workoutSchema.safeParse(imported).success);
 assert.equal(JSON.stringify(workout),before);
});
test("cardio export includes measured unfinished rows and skips unmeasured rows",()=>{
 const workout={...createWorkout(),exercises:[ex("ride","Cycle","Cardio",[set(0,{completed:false,durationSeconds:75}),set(1)])]};
 const imported=parseWorkoutTransfer(workoutToTransferText(workout));
 assert.equal(imported.exercises[0].sets.length,1);
 assert.equal(imported.exercises[0].sets[0].durationSeconds,75);
});
test("malformed explicit cardio text cannot silently turn into an exercise label",()=>{
 for(const row of ["Set 1: Cardio 10001 km / 2 s","Set 1: Cardio 2 km / 86401 s","Set 1: Cardio ? km / ? s","Set 1: Cardio 2 km / 1.5 s","Set 1: Cardio 2 km / 10 s @ RPE 11"]) {
  assert.throws(()=>parseWorkoutTransfer("ARCUS WORKOUT\nName: Synthetic\nBench\nSet 1: 70 kg x 5 reps\nCycle\n"+row));
 }
});

test("zero-only measurements remain incomplete and retain zero rather than null",()=>{
 const workout={...createWorkout(),exercises:[ex("walk","Walk","Cardio",[set(0,{distanceKm:0,durationSeconds:null,completed:false}),set(1,{distanceKm:null,durationSeconds:0,completed:false})])]};
 const rows=parseWorkoutTransfer(workoutToTransferText(workout)).exercises[0].sets;
 assert.deepEqual(rows.map(s=>[s.distanceKm,s.durationSeconds,s.completed,s.completedAt]),[[0,null,false,null],[null,0,false,null]]);
});
test("explicit cardio cannot mix with strength under one heading",()=>{
 for(const rows of ["Set 1: 70 kg x 5 reps\nSet 2: Cardio 1 km / 100 s","Set 1: Cardio 1 km / 100 s\nSet 2: 70 kg x 5 reps"]) {
  assert.throws(()=>parseWorkoutTransfer("Name: Synthetic\nHybrid\n"+rows),/mix/);
 }
 assert.throws(()=>parseWorkoutTransfer("Name: Synthetic\nSet 1: Cardio 1 km / 10 s"),/heading/);
});
test("valid numeric bounds and small exponents roundtrip, overflow and underflow reject",()=>{
 const rows=parseWorkoutTransfer("Cycle\nSet 1: Cardio 10000 km / 86400 s @ RPE 10\nSet 2: Cardio 1e-7 km / ?").exercises[0].sets;
 assert.deepEqual(rows.map(s=>[s.distanceKm,s.durationSeconds,s.rpe]),[[10000,86400,10],[1e-7,null,null]]);
 for(const v of ["1e309", "1e-400", "-1", "NaN"]) assert.throws(()=>parseWorkoutTransfer("Cycle\nSet 1: Cardio "+v+" km / 10 s"));
});

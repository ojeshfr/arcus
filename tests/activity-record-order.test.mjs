import test from "node:test";
import assert from "node:assert/strict";
import { buildWorkoutActivity } from "../src/features/training/activity.ts";
const row=(id,completedAt,weight,status="completed")=>({id,name:id,startedAt:completedAt,completedAt,status,notes:"",restUntil:null,updatedAt:completedAt,exercises:[{id:"ex",exerciseId:"bench",name:"Bench",muscle:"Chest",equipment:"Barbell",restSeconds:90,sets:[{id:"set",index:0,weight,reps:5,rpe:null,completed:true,completedAt}]}]});
test("UTC chronological prior-year record prevents false PR on later lower weight",()=>{
 const previous=row("old","2025-01-01T00:20:00+02:00",90),later=row("new","2024-12-31T23:30:00-02:00",80);
 for(const input of [[previous,later],[later,previous]]){const day=buildWorkoutActivity(input,2025)[0];assert.equal(day.date,"2025-01-01");assert.ok(!day.isPersonalRecord);}
});
test("actual improvement across UTC year still marks PR",()=>assert.equal(buildWorkoutActivity([row("old","2025-01-01T00:20:00+02:00",80),row("new","2024-12-31T23:30:00-02:00",90)],2025)[0].isPersonalRecord,true));
test("fractional seconds and offsets use numeric instant order",()=>assert.deepEqual(buildWorkoutActivity([row("frac","2025-01-01T10:00:00.500Z",80),row("exact","2025-01-01T10:00:00Z",90)],2025)[0].workoutIds,["exact","frac"]));
test("invalid dates, drafts and future sessions are excluded",()=>{const rows=[row("invalid","2025-02-30T10:00:00Z",999),row("draft","2025-03-01T10:00:00Z",999,"active"),row("future","2099-01-01T00:00:00Z",999),row("valid","2025-03-01T12:00:00Z",80)];assert.deepEqual(buildWorkoutActivity(rows,2025).map(d=>d.workoutIds),[["valid"]]);assert.equal(buildWorkoutActivity(rows,2025)[0].isPersonalRecord,true);});
test("same instant output is deterministic with distinct IDs",()=>{const a=row("a","2025-01-01T01:00:00+01:00",70),b=row("b","2025-01-01T00:00:00Z",75);assert.deepEqual(buildWorkoutActivity([b,a],2025),buildWorkoutActivity([a,b],2025));});

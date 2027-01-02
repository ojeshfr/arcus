import test from "node:test";
import assert from "node:assert/strict";
import * as history from "../src/features/workouts/filter.ts";
const rows=[" CHEST ","Back","chest","Chest","   ","","Upper Chest","Pecs"].map((muscle,index)=>({id:String(index),name:"Gym session",notes:"Tempo",startedAt:"2027-01-01T12:00:00Z",completedAt:index===2?"2027-01-01T13:00:00Z":index===3?"2027-01-02T13:00:00Z":"2027-01-01T13:00:00Z",exercises:[{name:"Bench",exerciseId:index===3?"other":"bench",muscle}]}));
const empty={query:"",exerciseId:"",muscle:"",fromDate:"",toDate:""};
process.env.TZ="Asia/Kolkata";
test("case-equivalent muscle labels are one option; blank and distinct labels handled",()=>{
 assert.deepEqual(history.getMuscleOptions(rows),["Back","Chest","Pecs","Upper Chest"]);
 assert.deepEqual(history.getMuscleOptions(rows.slice(0,3)),["Back","CHEST"]);
});
test("all case and whitespace variants match without semantic aliases or mutation",()=>{
 const before=JSON.stringify(rows);
 for(const muscle of ["Chest","chest"," CHEST "]) assert.deepEqual(history.filterWorkoutHistory(rows,{...empty,muscle}).map(w=>w.id),["0","2","3"]);
 assert.equal(JSON.stringify(rows),before);
});
test("normalized muscle composes with exercise query date and blank filters",()=>{
 assert.deepEqual(history.filterWorkoutHistory(rows,{...empty,muscle:" chest ",exerciseId:"bench",query:"tempo",fromDate:"2027-01-01",toDate:"2027-01-01"}).map(w=>w.id),["0","2"]);
 assert.equal(history.filterWorkoutHistory(rows,{...empty,muscle:"  "}).length,rows.length);
});

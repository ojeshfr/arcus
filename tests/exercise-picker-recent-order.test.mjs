import test from "node:test";
import assert from "node:assert/strict";
import {exerciseCatalog} from "../src/features/exercises/catalog.ts";
import {filterPickerExercises} from "../src/features/exercises/picker.ts";
const now=Date.parse("2027-01-02T00:00:00Z");
const filters={query:"",muscle:"",equipment:"",collection:"recent"};
const prefs=[
 {id:"back-squat",favorite:false,usedAt:"2027-01-01T00:00:00Z",useCount:1},
 {id:"barbell-bench-press",favorite:false,usedAt:"2026-12-05T00:00:00Z",useCount:50},
 {id:"barbell-curl",favorite:true,usedAt:"2027-01-01T00:00:00Z",useCount:2},
 {id:"lat-pulldown",favorite:true,usedAt:"2026-12-03T00:00:00Z",useCount:3},
 {id:"pec-deck",favorite:true,usedAt:"2027-01-03T00:00:00Z",useCount:100},
 {id:"dumbbell-bench",favorite:true,usedAt:"invalid",useCount:10}
];
const catalog=exerciseCatalog.filter(e=>prefs.some(p=>p.id===e.id));
test("recent exercise picker uses time, count ties, and valid inclusive window",()=>{
 assert.deepEqual(filterPickerExercises(catalog,prefs,filters,now).map(e=>e.id),["barbell-curl","back-squat","barbell-bench-press","lat-pulldown"]);
});
test("all and favorite sorting keep frequency-based behavior",()=>{
 assert.deepEqual(filterPickerExercises(catalog,prefs,{...filters,collection:"all"},now).map(e=>e.id),["barbell-bench-press","lat-pulldown","barbell-curl","back-squat","pec-deck","dumbbell-bench"]);
 assert.deepEqual(filterPickerExercises(catalog,prefs,{...filters,collection:"favorites"},now).map(e=>e.id),["lat-pulldown","barbell-curl","pec-deck","dumbbell-bench"]);
});

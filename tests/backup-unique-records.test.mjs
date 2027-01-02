import test from "node:test";
import assert from "node:assert/strict";
import {parseBackup} from "../src/features/import-export/restore-schema.ts";
const time="2027-01-01T00:00:00.000Z";
const workout={id:"synthetic-id",name:"Example",startedAt:time,completedAt:time,status:"completed",exercises:[],notes:"",restUntil:null,updatedAt:time};
const program={id:"synthetic-id",name:"Example",goal:"",days:[],createdAt:time,updatedAt:time};
const physique={id:"synthetic-id",kind:"bodyweight",metric:"Weight",value:70,unit:"kg",measuredAt:time,notes:""};
const exercise={id:"synthetic-id",name:"Example",muscle:"Chest",equipment:"Barbell",pattern:"Push",aliases:[],restSeconds:90};
const settings={id:"synthetic-id",updatedAt:time};
const recap={id:"synthetic-id",start:"2027-01-01",end:"2027-01-02",sessions:1,volume:1,records:1,streak:1,updatedAt:time};
const preference={id:"synthetic-id",favorite:true,useCount:1,usedAt:null};
const backup={arcus:3,workouts:[],programs:[],physique:[],customExercises:[]};
const parse=(extra)=>parseBackup(JSON.stringify({...backup,...extra}));
for(const [key,row] of Object.entries({workouts:workout,programs:program,physique,customExercises:exercise,exerciseSettings:settings,recaps:recap,preferences:preference})){
 test(`${key} duplicate ID rejected before restore`,()=>assert.throws(()=>parse({[key]:[row,{...row}]}),e=>e.message.includes(key)&&!e.message.includes(row.id)));
}
test("active draft must not collide with history",()=>assert.throws(()=>parse({workouts:[workout],activeWorkout:{...workout,status:"active",completedAt:null}}),e=>e.message.includes("activeWorkout")&&!e.message.includes(workout.id)));
test("independent collections may share IDs and catalog may repeat custom entries",()=>{const result=parse({workouts:[workout],activeWorkout:{...workout,id:"draft",status:"active",completedAt:null},programs:[program],physique:[physique],customExercises:[exercise],exercises:[exercise],exerciseSettings:[settings],recaps:[recap],preferences:[preference]});assert.equal(result.workouts.length,1);assert.equal(result.activeWorkout.id,"draft");assert.equal(result.customExercises[0].id,result.exercises[0].id);});
test("legacy v2 and records with distinct exact IDs remain valid",()=>{assert.equal(parse({arcus:2,workouts:[workout,{...workout,id:"second"}]}).workouts.length,2);assert.equal(parse({arcus:2}).arcus,2);});

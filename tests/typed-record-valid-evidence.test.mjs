import test from "node:test";
import assert from "node:assert/strict";
import {detectRecords} from "../src/features/training/logic.ts";
const set=(weight,reps,extra={})=>({weight,reps,completed:true,setType:"working",...extra});
const row=(id,date,sets,extra={})=>({id,completedAt:date,startedAt:date,status:"completed",exercises:[{exerciseId:"bench",name:"Bench",sets}],...extra});
test("invalid and future timestamps do not create typed PRs",()=>{const good=row("good","2026-01-01T09:00:00Z",[set(80,1)]);const rows=[row("bad","2026-02-30T10:00:00Z",[set(900,1)]),row("future","2099-01-01T10:00:00Z",[set(999,1)]),row("invalid","bad",[set(1000,1)]),good];assert.ok(detectRecords(rows).every(r=>r.workoutId==="good"));assert.equal(detectRecords(rows).length,2);});
test("legacy missing completion uses valid start only",()=>{const legacy=row("legacy","2026-02-01T10:00:00Z",[set(80,1)],{completedAt:null});assert.equal(detectRecords([legacy]).length,2);});
test("invalid loads and fractional reps cannot produce typed records",()=>{const sets=[set(Infinity,1),set(100,Infinity),set(100,2.5),set(NaN,1),set(50,5),set(0,1),set(-1,1)];const actual=detectRecords([row("good","2026-01-01T09:00:00Z",sets)]);assert.deepEqual(actual.map(r=>r.type).sort(),["estimated_1rm","volume"]);assert.equal(actual.find(r=>r.type==="volume").value,250);assert.ok(actual.every(r=>Number.isFinite(r.value)));});
test("overflowing volume or e1rm cannot poison sibling valid measurements",()=>{const actual=detectRecords([row("overflow","2026-01-01T09:00:00Z",[set(Number.MAX_VALUE,12),set(50,5)])]);assert.ok(actual.every(r=>Number.isFinite(r.value)));assert.equal(actual.find(r=>r.type==="volume").value,250);});

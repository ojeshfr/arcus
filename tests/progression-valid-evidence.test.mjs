import test from "node:test";
import assert from "node:assert/strict";
import {nextLoad} from "../src/features/training/logic.ts";
const rule={type:"double",repMin:8,repMax:12,increment:2.5,deloadPercent:10,deloadAfterFails:2};
const set=(weight,reps,completed=true,extra={})=>({weight,reps,completed,setType:"working",...extra});
const ex=(...sets)=>({sets});
test("invalid completed loads cannot create nonfinite or fabricated progression",()=>{for(const weight of [Infinity,NaN,-10]){const result=nextLoad([ex(set(weight,12))],rule);assert.equal(result.load,null);assert.equal(result.change,0);}});
test("invalid completed measurements block increase",()=>{for(const bad of [set(80,Infinity),set(80,12.5),set(Infinity,12)]){const result=nextLoad([ex(set(80,12),bad)],rule);assert.equal(result.load,80);assert.equal(result.change,0);}});
test("invalid progression rule cannot yield nonfinite or negative output",()=>{for(const changes of [{increment:Infinity},{increment:-10},{deloadPercent:Infinity}]){const result=nextLoad([ex(set(80,12))],{...rule,...changes});assert.equal(result.load,80);assert.equal(result.change,0);}});
test("valid warmup, bodyweight and failure behavior preserved",()=>{assert.equal(nextLoad([ex(set(40,12,true,{setType:"warmup"}),set(80,12))],rule).load,82.5);assert.equal(nextLoad([ex(set(null,12))],rule).load,null);assert.equal(nextLoad([ex(set(80,5)),ex(set(80,6))],rule).load,72);});
test("zero-rep failed attempts retain attempted load for consecutive deload",()=>{assert.equal(nextLoad([ex(set(80,0)),ex(set(80,0))],rule).load,72);assert.equal(nextLoad([ex(set(80,12),set(85,0))],rule).load,85);});

test("zero-rep attempts never become recommended repetition targets",()=>{for(const repMin of [0,NaN,-1,8.5,Infinity]){assert.equal(nextLoad([ex(set(80,0))],{...rule,repMin}).reps,1);assert.equal(nextLoad([ex(set(80,0),set(80,10))],{...rule,repMin}).reps,10);}assert.equal(nextLoad([ex(set(80,0))],rule).reps,8);assert.equal(nextLoad([ex(set(80,0),set(80,10))],rule).reps,10);});
test("nullish and sparse set evidence prevents fabricated progression",()=>{for(const invalid of [null,undefined,0]){const result=nextLoad([ex(set(80,12),invalid)],rule);assert.equal(result.load,80);assert.equal(result.change,0);}const sparse=[set(80,12)];sparse.length=2;assert.equal(nextLoad([{sets:sparse}],rule).change,0);assert.equal(nextLoad([ex(set(80,5)),ex(set(80,5),null)],rule).change,0);});
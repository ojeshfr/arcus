import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateWorkoutTotals} from '../src/features/workouts/model.ts';
const set=Object.freeze({id:'set',weight:80,reps:5,completed:true,setType:'working'});
const row=Object.freeze({sets:Object.freeze([set]),muscle:'Chest'});
const fixture=Object.freeze({startedAt:'2026-12-30T23:59:50.000+05:30',completedAt:'2026-12-31T00:00:00.600+05:30',exercises:Object.freeze([row])});
const totals=(startedAt,completedAt)=>calculateWorkoutTotals(Object.freeze({...fixture,startedAt,completedAt}));
const expected=durationSeconds=>({sets:1,reps:5,volume:400,durationSeconds});
test('invalid legacy start with valid completion yields finite zero duration',()=>{assert.deepEqual(totals('invalid',fixture.completedAt),expected(0));});
test('invalid legacy completion with valid start yields finite zero duration',()=>{assert.deepEqual(totals(fixture.startedAt,'invalid'),expected(0));});
test('absent completion, reversed timestamps and equal timestamps stay zero',()=>{assert.deepEqual(totals(fixture.startedAt,null),expected(0));assert.deepEqual(totals(fixture.completedAt,fixture.startedAt),expected(0));assert.deepEqual(totals(fixture.startedAt,fixture.startedAt),expected(0));});
test('timezone offsets and subsecond rounding preserve actual elapsed time',()=>{assert.deepEqual(calculateWorkoutTotals(fixture),expected(11));assert.deepEqual(totals('2026-12-30T23:59:50.000+05:30','2026-12-30T18:30:00.400Z'),expected(10));});
test('real long workouts keep exact duration and original data',()=>{const original=JSON.stringify(fixture);assert.deepEqual(totals('2026-12-30T00:00:00Z','2027-01-01T00:00:00Z'),expected(172800));assert.equal(JSON.stringify(fixture),original);});

test('malformed non-string legacy dates never coerce into bogus years',()=>{for(const value of [0,12345,undefined,null,{},[],new Date('2026-12-30T12:00:00Z')]){assert.deepEqual(totals(value,fixture.completedAt),expected(0));assert.deepEqual(totals(fixture.startedAt,value),expected(0));}});

import test from 'node:test';
import assert from 'node:assert/strict';
import {filterWorkoutHistory} from '../src/features/workouts/filter.ts';
process.env.TZ = 'UTC';
const filters={query:'',exerciseId:'',muscle:'',fromDate:'',toDate:''};
const make=(id,name,notes,exercise)=>({id,name,notes,startedAt:'2026-12-30T10:00:00Z',completedAt:'2026-12-30T11:00:00Z',exercises:[{exerciseId:id,name:exercise,muscle:'Chest'}]});
const rows=[make('name','Cafe\u0301','Session','Bench'),make('note','Session','R\u00e9cup\u00e9ration','Bench'),make('exercise','Session','Notes','D\u00e9velopp\u00e9'),make('plain','Cafe','Session','Bench'),make('nonLatin','\u1100\u1161','Session','Bench')];
const ids=(query,extra={})=>filterWorkoutHistory(rows,{...filters,query,...extra}).map(r=>r.id);
test('canonical-equivalent workout names match in both directions without stripping accents',()=>{assert.deepEqual(ids(' CAF\u00c9 '),['name']);assert.deepEqual(ids('Cafe\u0301'),['name']);assert.deepEqual(ids('Cafe'),['plain']);});
test('decomposed query matches composed notes and exercise names',()=>{assert.deepEqual(ids('Re\u0301cupe\u0301ration'),['note']);assert.deepEqual(ids('De\u0301veloppe\u0301'),['exercise']);});
test('canonical composition handles non-Latin text and does not fold compatibility characters',()=>{assert.deepEqual(ids('\uac00'),['nonLatin']);assert.deepEqual(ids('Ｃａｆｅ'),[]);});
test('normalization preserves filtering, source ordering and records',()=>{const snapshot=JSON.stringify(rows);assert.deepEqual(ids('CAF\u00c9',{exerciseId:'name',muscle:'chest',fromDate:'2026-12-30',toDate:'2026-12-30'}),['name']);assert.deepEqual(ids('CAF\u00c9',{exerciseId:'plain'}),[]);assert.deepEqual(ids(''),rows.map(r=>r.id));assert.equal(JSON.stringify(rows),snapshot);});

test('composed name matches decomposed query and matching rows keep source order',()=>{
  const input=[make('a','Caf\u00e9 training','','Bench'),make('b','Other','','Bench'),make('c','Cafe\u0301 strength','','Bench')];
  for(const row of input){for(const exercise of row.exercises)Object.freeze(exercise);Object.freeze(row.exercises);Object.freeze(row);}
  Object.freeze(input);
  const result=filterWorkoutHistory(input,Object.freeze({...filters,query:'CAFE\u0301'}));
  assert.deepEqual(result.map(row=>row.id),['a','c']);assert.notEqual(result,input);assert.equal(result[0],input[0]);assert.equal(result[1],input[2]);
});

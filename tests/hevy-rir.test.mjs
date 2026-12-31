import test from 'node:test';
import assert from 'node:assert/strict';
import {mapRow} from '../src/features/import-export/hevy/validator.ts';
import {analyzeHevyCsv} from '../src/features/import-export/hevy/parser.ts';
import {buildImportedWorkouts} from '../src/features/import-export/importer.ts';
import {exerciseCatalog} from '../src/features/exercises/catalog.ts';
const base={date:'2027-01-01T07:00:00Z',exercise_name:'Barbell Bench Press',weight:'80',reps:'8'};
const read=extra=>{const row={...base,...extra};return mapRow(row,Object.keys(row),2);};
test('RIR is preserved independently from RPE during import', async()=>{
 assert.equal(read({rir:'2'}).row.rpe,null);assert.equal(read({rir:'2'}).row.rir,2);
 assert.equal(read({rir:'0',rpe:'10'}).row.rir,0);assert.equal(read({rir:'0',rpe:'10'}).row.rpe,10);
 assert.equal(read({rpe:'8'}).row.rpe,8);assert.equal(read({rpe:'8'}).row.rir,null);
 for(const rir of ['bad','6','-1','1x2']) assert.equal(read({rir}).row,null,rir);
 const analysis=await analyzeHevyCsv('date,exercise_name,weight,reps,rir\n2027-01-01T07:00:00Z,Barbell Bench Press,80,8,2',exerciseCatalog);
 const imported=buildImportedWorkouts(analysis,exerciseCatalog).workouts[0].exercises[0].sets[0];
 assert.equal(imported.rir,2);assert.equal(imported.rpe,null);
});

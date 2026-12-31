import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeHevyCsv} from '../src/features/import-export/hevy/parser.ts';
import {buildImportedWorkouts} from '../src/features/import-export/importer.ts';
import {exerciseCatalog} from '../src/features/exercises/catalog.ts';
const analyze=names=>analyzeHevyCsv(['date,exercise_name,weight,reps',...names.map(name=>`2027-01-01T07:00:00Z,${name},80,8`)].join('\n'),exerciseCatalog);
test('custom mapping overrides catalog and keeps custom and known exercise sets separate',async()=>{
 const auto=await analyze(['Barbell Bench Press']);
 assert.equal(buildImportedWorkouts(auto,exerciseCatalog).workouts[0].exercises[0].exerciseId,'barbell-bench-press');
 const custom=buildImportedWorkouts(auto,exerciseCatalog,'kg',[],{'Barbell Bench Press':'custom'}).workouts[0].exercises[0];
 assert.equal(custom.exerciseId,'imported-barbell-bench-press');assert.equal(custom.muscle,'Imported');
 for(const names of [['Bench Press','Barbell Bench Press','Barbell Bench Press'],['Barbell Bench Press','Bench Press','Barbell Bench Press']]){
   const analysis=await analyze(names);
   const w=buildImportedWorkouts(analysis,exerciseCatalog,'kg',[],{'Bench Press':'barbell-bench-press','Barbell Bench Press':'custom'}).workouts[0];
   assert.equal(w.exercises.length,2);assert.equal(w.exercises.find(e=>e.exerciseId==='imported-barbell-bench-press').sets.length,2);
   assert.equal(w.exercises.find(e=>e.exerciseId==='barbell-bench-press').sets.length,1);
 }
});

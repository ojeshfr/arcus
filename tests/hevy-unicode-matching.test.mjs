import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeExerciseName,normalizeLabel} from '../src/features/import-export/hevy/normalizer.ts';
import {matchExercise} from '../src/features/import-export/hevy/mapper.ts';
const ex=(name,aliases=[])=>({name,aliases});
test('multilingual exercises do not collapse to empty or unrelated matches',()=>{
 assert.equal(normalizeExerciseName('卧推'),'卧推');assert.equal(normalizeExerciseName('深蹲'),'深蹲');assert.equal(normalizeExerciseName('स्क्वाट'),'स्क्वाट');
 assert.equal(normalizeExerciseName('Pécho Press'),'pecho press');assert.equal(normalizeLabel('Workout Name'),'workout_name');
 assert.equal(matchExercise('深蹲',[ex('卧推')]).status,'unknown');
 assert.equal(matchExercise('深蹲',[ex('Barbell Squat',['深蹲'])]).exercise?.name,'Barbell Squat');
 for(const blank of ['', '---', '🏋️']) assert.deepEqual(matchExercise(blank,[ex('Bench Press'),ex('...')]),{sourceName:blank,status:'unknown',candidates:[]});
 assert.deepEqual(matchExercise('Bench',[ex('Bench Press'),ex('...')]).candidates.map(x=>x.name),['Bench Press']);
});

test('compatibility decomposition exposes case-insensitive letters before normalization',()=>{assert.equal(normalizeLabel('\u{1d400} Weight'),'a_weight');assert.equal(normalizeLabel('\u2122 Date'),'tm_date');assert.equal(normalizeExerciseName('\u{1d400} Press'),'a press');assert.equal(normalizeExerciseName('I\u0307ncline Press'),'incline press');const a=normalizeExerciseName('\u{1d400} Press');assert.equal(normalizeExerciseName(a),a);});
import test from 'node:test';
import assert from 'node:assert/strict';
import {mapRow} from '../src/features/import-export/hevy/validator.ts';
const base={date:'2027-01-01T07:00:00Z',exercise_name:'Barbell Bench Press'};
const read=extra=>{const row={...base,...extra};return mapRow(row,Object.keys(row),2);};
test('import rejects malformed weight and reps rather than inventing measurements',()=>{
 for(const weight of ['bad','1e3','12abc34','-10','1.2.3','1,234.5'])assert.equal(read({weight,reps:'8'}).row,null,weight);
 for(const reps of ['bad','1e2','10x12','8.5','-1','8kg'])assert.equal(read({weight:'80',reps}).row,null,reps);
 assert.equal(read({weight_kg:'80 lb',reps:'8'}).row,null);
 assert.equal(read({weight:'',reps:''}).row.weight,null);assert.equal(read({weight:'0',reps:'0'}).row.reps,0);
 assert.equal(read({weight_kg:'22,5 kg',reps:'10.0'}).row.weight,22.5);
 const lb=read({weight:'225 lbs',reps:'5'}).row;assert.equal(lb.weight,225);assert.equal(lb.unit,'lb');
});

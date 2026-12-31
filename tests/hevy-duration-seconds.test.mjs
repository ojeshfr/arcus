import test from 'node:test';
import assert from 'node:assert/strict';
import {mapRow} from '../src/features/import-export/hevy/validator.ts';
const base={date:'2027-01-01T07:00:00Z',exercise_name:'Barbell Bench Press'};
const read=extra=>{const row={...base,...extra};return mapRow(row,Object.keys(row),2).row.durationSeconds;};
test('explicit duration seconds are never scaled as minutes',()=>{
 for(const n of [0,1,30,599,600,3600])assert.equal(read({duration_sec:String(n)}),n);
 assert.equal(read({seconds:'30'}),30);assert.equal(read({duration:'3600',duration_sec:'30'}),3600);
 assert.equal(read({duration:'30'}),1800);assert.equal(read({duration:'',duration_sec:'30'}),30);
});

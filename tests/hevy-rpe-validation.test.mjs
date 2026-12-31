import test from 'node:test';
import assert from 'node:assert/strict';
import {mapRow} from '../src/features/import-export/hevy/validator.ts';
const base={date:'2027-01-01T07:00:00Z',exercise_name:'Bench',weight:'80',reps:'8'};
const read=extra=>{const row={...base,...extra};return mapRow(row,Object.keys(row),2);};
test('malformed exertion never imports as RPE zero',()=>{
 for(const rpe of ['bad','8kg','1e1','8/10','-1','11','10.1'])assert.equal(read({rpe}).row,null,rpe);
 for(const [rpe,expected] of [['0',0],['8,5',8.5],['10',10],['.5',.5]])assert.equal(read({rpe}).row.rpe,expected);
 assert.equal(read({rpe:''}).row.rpe,null);assert.equal(read({rir:'2'}).row.rpe,null);assert.equal(read({rir:'2'}).row.rir,2);
});

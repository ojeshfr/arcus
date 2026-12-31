import test from 'node:test';
import assert from 'node:assert/strict';
import {mapRow} from '../src/features/import-export/hevy/validator.ts';
const base={date:'2027-01-01T07:00:00Z',exercise_name:'Bench'};
const read=extra=>{const row={...base,...extra};return mapRow(row,Object.keys(row),2).row;};
test('unit is resolved from the selected weight column, not unrelated headers',()=>{
 for(const extra of [{weight_kg:'80',weight_lb:'176.37'},{weight_lb:'176.37',weight_kg:'80'}]){const result=read(extra);assert.equal(result.weight,80);assert.equal(result.unit,'kg');}
 assert.equal(read({weight_lb:'176.37'}).unit,'lb');assert.equal(read({weight_kg:'80'}).unit,'kg');
 assert.equal(read({weight:'80',weight_lb:'176.37'}).unit,'unknown');assert.equal(read({weight:'80',notes_lb:'x'}).unit,'unknown');
 assert.equal(read({weight_kg:'80 lb',weight_lb:'176.37'}),null);assert.equal(read({weight:'80 kg'}).unit,'kg');
});

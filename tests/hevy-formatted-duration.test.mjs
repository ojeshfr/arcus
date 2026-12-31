import test from 'node:test';
import assert from 'node:assert/strict';
import {mapRow} from '../src/features/import-export/hevy/validator.ts';
const base={date:'2027-01-01T07:00:00Z',exercise_name:'Bench',weight:'80',reps:'8'};
const read=extra=>{const row={...base,...extra};return mapRow(row,Object.keys(row),2);};
test('formatted workout durations are parsed as clocks or explicit units',()=>{
 for(const [raw,expected] of [['1h 30m',5400],['1:30:00',5400],['90:00',5400],['45:30',2730],['1h30m',5400],['45m',2700],['30s',30],['1 hour 2 minutes 3 seconds',3723],['30',1800],['3600',3600],['0',0]]) assert.equal(read({duration:raw}).row.durationSeconds,expected,raw);
 assert.equal(read({duration_sec:'30'}).row.durationSeconds,30);
 assert.equal(read({duration:'45m',duration_sec:'bad'}).row.durationSeconds,2700);
 assert.equal(read({duration:'',seconds:'30'}).row.durationSeconds,30);
 for(const duration of ['bad','1h garbage','1h 30','1h 2h','1:60:00','45:99','-10','1e5','9'.repeat(100)]) assert.equal(read({duration}).row,null,duration);
 assert.equal(read({duration_sec:'1h'}).row,null);
});

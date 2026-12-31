import test from 'node:test';
import assert from 'node:assert/strict';
import { exportHevyCsv, HEVY_STRONG_HEADERS } from '../src/features/import-export/hevy/exporter.ts';
import { analyzeHevyCsv } from '../src/features/import-export/hevy/parser.ts';
import { parseCsv } from '../src/features/import-export/csv.ts';
import { mapRow } from '../src/features/import-export/hevy/validator.ts';
const start = '2027-01-01T07:00:00.000Z';
const workout = (completedAt, startedAt=start) => ({ startedAt, completedAt, name: 'Short workout', notes:'test', exercises:[{ name:'Bench Press', sets:[{ completed:true,weight:50,reps:5,rpe:8 },{completed:false,weight:20,reps:2}] }] });
const round = async (seconds) => {const csv=exportHevyCsv([workout(new Date(Date.parse(start)+seconds*1000).toISOString())]);return analyzeHevyCsv(csv,[]);};
test('short and long workouts preserve elapsed seconds on self roundtrip', async()=> {
 for (const seconds of [0,1,59,60,240,599,600,3600,3601,3660,3661,86399,86400,90061,360000]) { const a=await round(seconds);assert.deepEqual(a.issues,[]);assert.equal(a.rows[0].durationSeconds,seconds,'seconds '+seconds);assert.equal(a.rows.length,1);assert.equal(a.rows[0].weight,50);assert.equal(a.rows[0].reps,5);assert.equal(a.rows[0].rpe,8);assert.deepEqual(a.headers,HEVY_STRONG_HEADERS);}
});
test('missing dates and reversed timing remain bounded',async()=>{
 for (const v of [null,undefined,'2026-12-31T07:00:00Z']) {const a=await analyzeHevyCsv(exportHevyCsv([workout(v)]),[]);assert.equal(a.rows[0].durationSeconds,0);}
 const invalid=await analyzeHevyCsv(exportHevyCsv([workout('not-a-date')]),[]);assert.equal(invalid.rows[0].durationSeconds,null);
});
test('upper date limit emits a bounded duration without weakening CSV formula sanitization',()=>{
 const start='+275760-09-12T23:59:59.400Z';
 const table=parseCsv(exportHevyCsv([workout('+275760-09-13T00:00:00.000Z',start)]));
 assert.equal(table.rows[0].Duration,'0s');
 assert.equal(table.rows[0].Date,"'"+start);
 const parsed=mapRow({...table.rows[0],Date:start},table.headers,2);
 assert.deepEqual(parsed.issues,[]);assert.equal(parsed.row.durationSeconds,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {muscleRecovery} from '../src/features/training/muscle-recovery.ts';
const now=new Date('2026-12-10T12:00:00Z');
const workout=(muscle,at)=>({id:muscle,startedAt:at,completedAt:at,status:'completed',exercises:[{id:muscle,exerciseId:muscle,name:'Custom movement',muscle,sets:[{id:muscle,completed:true,setType:'working',completedAt:at}]}]});
test('same muscle with imported/custom capitalization uses one row and latest timestamp',()=>{
 const records=[workout('Chest','2026-12-05T12:00:00Z'),workout(' chest ','2026-12-10T10:00:00Z'),workout('CHEST','2026-12-09T12:00:00Z')];
 const value=muscleRecovery(records,now); assert.equal(value.length,1); assert.deepEqual(value[0],{muscle:'Chest',status:'recovering',lastTrainedAt:'2026-12-10T10:00:00.000Z',hoursSinceTraining:2,workingSetsLast7Days:3});
});
test('specific muscle label remains distinct and whitespace-only remains excluded',()=>{
 const value=muscleRecovery([workout('Chest','2026-12-05T12:00:00Z'),workout('Upper chest','2026-12-10T10:00:00Z'),workout('   ','2026-12-10T11:00:00Z')],now); assert.equal(value.length,2);
});
test('ignored warmups and future timestamps cannot choose the display label; weekly boundary is inclusive',()=>{
 const warmup=workout('CHEST','2026-12-10T11:00:00Z');warmup.exercises[0].sets[0].setType='warmup';
 const future=workout('CHEST','2026-12-10T12:00:00.001Z');
 const records=[warmup,future,workout('chest','2026-12-03T11:59:59.999Z'),workout('Chest','2026-12-03T12:00:00Z'),workout('CHEST','2026-12-10T12:00:00Z')];
 const before=JSON.stringify(records); const value=muscleRecovery(records,now);
 assert.deepEqual(value,[{muscle:'chest',status:'recovering',lastTrainedAt:'2026-12-10T12:00:00.000Z',hoursSinceTraining:0,workingSetsLast7Days:2}]); assert.equal(JSON.stringify(records),before);
});
test('merged labels preserve exact recovery threshold and Unicode case identity',()=>{
 const value=muscleRecovery([workout('Épaule','2026-12-07T12:00:00Z'),workout('épaule','2026-12-08T12:00:00Z')],now);
 assert.deepEqual(value,[{muscle:'Épaule',status:'ready',lastTrainedAt:'2026-12-08T12:00:00.000Z',hoursSinceTraining:48,workingSetsLast7Days:2}]);
});
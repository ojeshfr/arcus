import test from 'node:test';
import assert from 'node:assert/strict';
import {getReadinessScore,findPlateauSignals} from '../src/features/analytics/intelligence.ts';
const now=Date.parse('2027-01-02T12:00:00Z'), DAY=86400000;
const row=(weight=80,sets=1,exerciseId='bench',name='Bench')=>({exerciseId,name,muscle:'Chest',sets:Array.from({length:sets},()=>({completed:true,weight,reps:8}))});
const w=(id,date,exercises=[row()],status='completed')=>({id,completedAt:typeof date==='number'?new Date(date).toISOString():date,startedAt:'2026-12-01T10:00:00Z',status,exercises});
test('only completed valid historical sessions are evidence for progress score',()=>{
 const invalid=[w('future',now+1),w('active',now-DAY,[row()],'active'),w('invalid','bad'),w('rolled','2026-12-32T10:00:00Z'),w('old',now-14*DAY-1)];
 assert.equal(getReadinessScore(invalid,null,now),0);assert.equal(getReadinessScore([w('boundary',now-14*DAY)],null,now),29);
 assert.equal(getReadinessScore([w('today',now)],null,now),29);
});
test('latest chronological session drives effort; invalid numeric check-in is ignored',()=>{
 const sessions=[w('older',now-2*DAY,[row(80,1)]),w('latest',now-DAY,[row(80,6)])];
 assert.equal(getReadinessScore(sessions,null,now),53);assert.equal(getReadinessScore(sessions,NaN,now),53);assert.equal(getReadinessScore(sessions,Infinity,now),53);
 assert.equal(getReadinessScore(sessions,100,now),63);assert.equal(getReadinessScore(sessions,-5,now),53);
});
test('duplicate exercise rows in one session do not manufacture three sessions',()=>{
 const repeated=w('one',now-DAY,[row(),row(),row()]);assert.deepEqual(findPlateauSignals([repeated],now),[]);
 const two=[repeated,w('two',now-2*DAY)];assert.deepEqual(findPlateauSignals(two,now),[]);
 const three=[repeated,w('two',now-2*DAY),w('three',now-3*DAY)];const result=findPlateauSignals(three,now);assert.equal(result.length,1);assert.equal(result[0].estimates.length,3);
});
test('plateau trend uses chronology, one best working set per session, and excludes invalid or future rows',()=>{
 const low=w('old',now-3*DAY),middle=w('middle',now-2*DAY),high=w('new',now-DAY,[row(80),row(100,1,'bench','Renamed')]);
 assert.deepEqual(findPlateauSignals([low,high,middle],now),[]);
 const steady=[w('old',now-3*DAY),w('new',now-DAY,[row(70),row(80)]),middle,w('future',now+DAY,[row(200)]),w('invalid','not-a-date',[row(200)]),w('active',now-1,[row(200)],'active')];
 const result=findPlateauSignals(steady,now);assert.equal(result.length,1);assert.equal(result[0].estimates.length,3);assert.ok(Math.abs(result[0].change)<2);
});

test('duplicate session IDs are counted once without mutating input',()=>{
 const history=Object.freeze([w('duplicate',now-3*DAY),w('duplicate',now-DAY,[row(80,4)]),w('duplicate',now-2*DAY)]);
 assert.equal(getReadinessScore(history,null,now),30);assert.deepEqual(findPlateauSignals(history,now),[]);assert.equal(history[0].completedAt,new Date(now-3*DAY).toISOString());
});
test('latest eight distinct sessions are selected after qualification',()=>{
 const sessions=Array.from({length:9},(_,i)=>w(`session-${i}`,now-(i+1)*DAY,[row(i===8?150:80)]));
 const futures=[w('future',now+DAY,[row(200)]),w('bad','bad',[row(200)])];
 const result=findPlateauSignals([...futures,...sessions.reverse()],now);assert.equal(result.length,1);assert.equal(result[0].estimates.length,8);assert.equal(result[0].change,0);
});
test('plateau rounding is symmetric at half-percent boundaries and never emits negative zero',()=>{const series=(last)=>[100,100,last].map((weight,i)=>w('synthetic-'+i,now-(3-i)*DAY,[{exerciseId:'bench',name:'Bench',muscle:'Chest',sets:[{completed:true,weight,reps:1}]}]));assert.deepEqual(findPlateauSignals(series(101.5),now),[]);assert.deepEqual(findPlateauSignals(series(98.5),now),[]);assert.equal(findPlateauSignals(series(99.6),now)[0].change,0);});
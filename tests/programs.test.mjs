import test from 'node:test';import assert from 'node:assert/strict';
import {programTemplates,createTemplateProgram} from '../src/features/programs/templates.ts';
import {programSchedule} from '../src/features/programs/schedule.ts';
test('all seven templates reference available exercises and valid schedules',()=>{assert.equal(programTemplates.length,7);for(const t of programTemplates){const p=createTemplateProgram(t.id);assert.ok(p.days.length>=t.daysPerWeek);assert.ok(p.days.every(d=>d.exercises.length&&d.exercises.every(e=>e.sets>0&&e.repMin<=e.repMax)));}});
test('enrollment respects start date, recovery days, duration and deload week',()=>{const p=createTemplateProgram('upper-lower');const enrollment={programId:p.id,startDate:'2026-10-05'};assert.equal(programSchedule(p,enrollment,new Date('2026-10-04T12:00:00')).started,false);assert.ok(programSchedule(p,enrollment,new Date('2026-10-05T12:00:00')).day);assert.equal(programSchedule(p,enrollment,new Date('2026-10-07T12:00:00')).day,null);assert.equal(programSchedule(p,enrollment,new Date('2026-10-26T12:00:00')).deload,true);assert.equal(programSchedule(p,enrollment,new Date('2027-02-01T12:00:00')).finished,true);});
test('alternating novice templates continue ABA then BAB; percentage targets vary',()=>{const p=createTemplateProgram('stronglifts');assert.deepEqual(p.days.map(d=>d.name),['A','B','A','B','A','B']);const bbb=createTemplateProgram('531-bbb');assert.deepEqual(bbb.days[8].exercises[0].setTargets.map(s=>s.reps),[5,3,1]);});
test('rotation programs advance by completed sessions rather than weekday and can be rescheduled',()=>{const p=createTemplateProgram('upper-lower');const start='2026-10-05';const enrollment={programId:p.id,startDate:start,scheduleMode:'rotation'};const complete=(day,completedAt)=>({id:crypto.randomUUID(),name:day.name,startedAt:completedAt,completedAt,status:'completed',programId:p.id,programDay:day.id,exercises:[],notes:'',restUntil:null,updatedAt:completedAt});const history=[complete(p.days[0],'2026-10-05T12:00:00Z')];assert.equal(programSchedule(p,enrollment,new Date('2026-10-20T12:00:00Z'),history).day.id,p.days[1].id);assert.equal(programSchedule(p,{...enrollment,nextWorkoutDate:'2026-10-22'},new Date('2026-10-20T12:00:00Z'),history).day,null);assert.equal(programSchedule(p,{...enrollment,nextDayId:p.days[3].id},new Date('2026-10-20T12:00:00Z'),history).day.id,p.days[3].id);});

test('rotation honors future enrollment start even when rescheduled earlier',()=>{
 const p=createTemplateProgram('upper-lower'), enrollment={programId:p.id,startDate:'2027-02-01',scheduleMode:'rotation'};
 const before=new Date('2027-01-30T12:00:00'), start=new Date('2027-02-01T12:00:00');
 for(const [nextWorkoutDate,expected] of [[undefined,'2027-02-01'],['2027-01-29','2027-02-01'],['2027-02-05','2027-02-05']]) {
  const s=programSchedule(p,{...enrollment,nextWorkoutDate},before);assert.equal(s.started,false);assert.equal(s.day,null);assert.equal(s.nextWorkoutDate,expected);assert.equal(s.finished,false);
 }
 const first=programSchedule(p,enrollment,start);assert.equal(first.started,true);assert.equal(first.day.id,p.days[0].id);assert.equal(first.nextWorkoutDate,null);
 const later=programSchedule(p,{...enrollment,nextWorkoutDate:'2027-02-05'},start);assert.equal(later.started,true);assert.equal(later.day,null);assert.equal(later.nextWorkoutDate,'2027-02-05');
 const calendar=programSchedule(p,{...enrollment,scheduleMode:'calendar'},before);assert.equal(calendar.started,false);assert.equal(calendar.day,null);assert.equal(calendar.nextWorkoutDate,null);
});
test('rotation ignores future completion timestamps when choosing the next session',()=>{
 const p=createTemplateProgram('upper-lower'); const enrollment={programId:p.id,startDate:'2027-01-01',scheduleMode:'rotation'};
 const now=new Date('2027-01-02T10:00:00Z');
 const complete=(completedAt,overrides={})=>({id:crypto.randomUUID(),name:'Session',startedAt:completedAt,completedAt,status:'completed',programId:p.id,programDay:p.days[0].id,exercises:[],notes:'',restUntil:null,updatedAt:completedAt,...overrides});
 for (const future of ['2027-01-03T10:00:00Z','2027-01-02T10:00:01Z']) {
  const s=programSchedule(p,enrollment,now,[complete(future)]); assert.equal(s.completedSessions,0); assert.equal(s.day.id,p.days[0].id); assert.equal(s.finished,false);
 }
 const beforeLocalStart=new Date(2026,11,31,23,59,59).toISOString();
 const history=[complete('2027-01-02T09:59:59Z'),complete(now.toISOString()),complete('2027-01-02T10:00:01Z'),complete('not-a-date'),complete('2027-01-02T09:00:00Z',{programId:'other'}),complete('2027-01-02T09:00:00Z',{status:'draft'}),complete(beforeLocalStart)];
 const actual=programSchedule(p,enrollment,now,history); assert.equal(actual.completedSessions,2); assert.equal(actual.day.id,p.days[2].id);
});
test('multi-week rotation repeats its template through the full declared duration',()=>{
 const now=new Date('2027-01-02T12:00:00Z');
 function check(template,weeks,expected){
  const p={...createTemplateProgram(template),durationWeeks:weeks};
  const enrollment={programId:p.id,startDate:'2027-01-01',scheduleMode:'rotation'};
  const history=n=>Array.from({length:n},(_,i)=>({id:`synthetic-${i}`,name:'Session',startedAt:'2027-01-01T10:00:00Z',completedAt:'2027-01-01T10:00:00Z',status:'completed',programId:p.id,programDay:p.days[i%p.days.length].id,exercises:[],notes:'',restUntil:null,updatedAt:'2027-01-01T10:00:00Z'}));
  for(const n of [0,Math.min(p.days.length,expected-1),expected-1]){
   const s=programSchedule(p,enrollment,now,history(n));assert.equal(s.finished,false,`${template} ${n}/${expected}`);assert.equal(s.day.id,p.days[n%p.days.length].id);
  }
  const finished=programSchedule(p,enrollment,now,history(expected));assert.equal(finished.finished,true);assert.equal(finished.day,null);
 }
 check('stronglifts',12,36);check('531-bbb',12,48);check('starting-strength',3,9);check('upper-lower',3,12);
});
test('rotation counts actual days in sparse and uneven final-cycle weeks, preserving manual selection',()=>{
 const base=createTemplateProgram('upper-lower');const now=new Date('2027-01-02T12:00:00Z');
 for(const [indices,weeks,expected] of [[[0,0,1],3,5],[[0,0,2],5,5],[[1,1],3,2],[[0,0,0],4,12]]){
  const p={...base,durationWeeks:weeks,days:indices.map((weekIndex,i)=>({...base.days[i],weekIndex}))};
  const enrolled={programId:p.id,startDate:'2027-01-01',scheduleMode:'rotation',nextDayId:p.days.at(-1).id};
  const history=n=>Array.from({length:n},(_,i)=>({id:`fixture-${i}`,completedAt:'2027-01-01T10:00:00Z',status:'completed',programId:p.id,exercises:[]}));
  assert.equal(programSchedule(p,enrolled,now,history(expected-1)).finished,false);
  assert.equal(programSchedule(p,enrolled,now,history(expected-1)).day.id,p.days.at(-1).id);
  assert.equal(programSchedule(p,enrolled,now,history(expected)).finished,true);
  assert.equal(programSchedule(p,enrolled,now,history(expected)).day,null);
 }
});
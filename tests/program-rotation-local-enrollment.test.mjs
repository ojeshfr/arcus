import test from "node:test";
import assert from "node:assert/strict";
import {programSchedule} from "../src/features/programs/schedule.ts";
const program={id:"p",durationWeeks:4,daysPerWeek:3,days:[{id:"d1",weekIndex:0},{id:"d2",weekIndex:0},{id:"d3",weekIndex:0}]};
const enrollment={startDate:"2027-01-01",scheduleMode:"rotation"};
const complete=(completedAt,extra={})=>({status:"completed",programId:"p",completedAt,...extra});
for(const [tz,before,midnight,later,expectedOffset] of [
 ["Asia/Kolkata","2026-12-31T18:29:59Z","2026-12-31T18:30:00Z","2026-12-31T23:30:00Z",-330],
 ["America/Los_Angeles","2027-01-01T07:59:59Z","2027-01-01T08:00:00Z","2027-01-01T12:00:00Z",480]
]){
 test("local enrollment date in "+tz,()=>{
  const saved=process.env.TZ;
  try{
   process.env.TZ=tz;assert.equal(new Date(midnight).getTimezoneOffset(),expectedOffset);
   const at=new Date(midnight);
   const actual=programSchedule(program,enrollment,at,[complete(before),complete(midnight),complete(new Date(at.getTime()+1000).toISOString()),complete("not-a-date"),complete(midnight,{programId:"other"}),complete(midnight,{status:"draft"})]);
   assert.equal(actual.completedSessions,1);assert.equal(actual.day.id,"d2");
   const morning=programSchedule(program,enrollment,new Date(later),[complete(before),complete(later)]);
   assert.equal(morning.completedSessions,1);assert.equal(morning.day.id,"d2");
  }finally{if(saved===undefined) delete process.env.TZ;else process.env.TZ=saved;}
 });
}

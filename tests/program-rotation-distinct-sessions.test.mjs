import test from "node:test";
import assert from "node:assert/strict";
import {programSchedule} from "../src/features/programs/schedule.ts";
const p={id:"p",durationWeeks:1,daysPerWeek:3,days:[{id:"d1",weekIndex:0},{id:"d2",weekIndex:0},{id:"d3",weekIndex:0}]};
const enrollment={startDate:"2027-01-01",scheduleMode:"rotation"};
const now=new Date("2027-04-01T12:00:00Z");
const a={id:"synthetic-1",status:"completed",programId:"p",completedAt:"2027-01-02T10:00:00Z"};
function check(history,count,day){const s=programSchedule(p,enrollment,now,history);assert.equal(s.completedSessions,count);assert.equal(s.day?.id,day);assert.equal(s.finished,count>=3);}
test("duplicate completion doesn't skip next program day",()=>check([a,{...a}],1,"d2"));
test("invalid calendar date doesn't advance rotation",()=>check([a,{...a,id:"synthetic-2",completedAt:"2027-02-30T10:00:00Z"}],1,"d2"));
test("an invalid first occurrence doesn't suppress a valid session",()=>check([{...a,completedAt:"2027-05-01T10:00:00Z"},a],1,"d2"));
test("distinct valid sessions complete the rotation",()=>check([a,{...a,id:"synthetic-2"},{...a,id:"synthetic-3"}],3,undefined));
test("legacy fixtures without identifiers remain distinct",()=>check([{...a,id:undefined},{...a,id:undefined}],2,"d3"));

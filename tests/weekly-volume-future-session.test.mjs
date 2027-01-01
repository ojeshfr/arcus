import test from "node:test";
import assert from "node:assert/strict";
import { buildWeeklyVolume } from "../src/features/analytics/engine.ts";
const make = (id, completedAt, weight, status="completed") => ({
  id, name: id, startedAt: completedAt, completedAt, status, exercises: [
    { id, exerciseId:"bench", name:"Bench", muscle:"Chest", sets:[{id, completed:true, weight, reps:5, setType:"working"}] }
  ]
});
test("weekly progress ignores future and unfinished sessions within the current week", () => {
  const now = new Date(2027,0,1,12);
  const rows = [
    make("past",new Date(2027,0,1,9).toISOString(),80),
    make("exact",now.toISOString(),40),
    make("future",new Date(2027,0,1,13).toISOString(),100),
    make("tomorrow",new Date(2027,0,2,9).toISOString(),100),
    make("draft",new Date(2027,0,1,10).toISOString(),100,"active"),
  ];
  for (const start of ["monday","sunday"]) {
    const week=buildWeeklyVolume(rows,1,now,start)[0];
    assert.equal(week.sessions,2);
    assert.equal(week.volume,600);
  }
});
test("weekly progress still counts historical completed sessions across week starts", () => {
  const now=new Date(2027,0,1,12);
  const sunday=new Date(2026,11,27,10).toISOString();
  const monday=new Date(2026,11,28,10).toISOString();
  const rows=[make("sunday",sunday,60),make("monday",monday,70),make("missing",null,100)];
  assert.deepEqual(buildWeeklyVolume(rows,2,now,"monday").map(w=>[w.sessions,w.volume]),[[1,300],[1,350]]);
  assert.deepEqual(buildWeeklyVolume(rows,2,now,"sunday").map(w=>[w.sessions,w.volume]),[[0,0],[2,650]]);
});
test("weekly volume compares precise instants and offset equivalents", () => {
  const now=new Date("2027-01-01T12:00:00.000Z");
  const rows=[
    make("before", "2027-01-01T17:29:59.999+05:30",20),
    make("exact-offset", "2027-01-01T17:30:00.000+05:30",40),
    make("after", "2027-01-01T17:30:00.001+05:30",100),
    make("stale-draft", "2026-12-28T10:00:00Z",100,"draft"),
  ];
  const week=buildWeeklyVolume(rows,1,now,"monday")[0];
  assert.deepEqual([week.sessions,week.volume],[2,300]);
});

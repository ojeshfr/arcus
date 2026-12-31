import test from "node:test";
import assert from "node:assert/strict";
import { buildWeightTrend, weightInKg } from "../src/features/weight/weight-trend.ts";

test("weight trend converts mixed units and uses observed entries in a trailing calendar week", () => {
  assert.ok(Math.abs(weightInKg({ date: "2026-10-01", weight: 220.462262, unit: "lbs" }) - 100) < 0.00001);
  const trend = buildWeightTrend([
    { date: "2026-10-01", weight: 80, unit: "kg" },
    { date: "2026-10-04", weight: 80.4, unit: "kg" },
    { date: "2026-10-08", weight: 176.37, unit: "lbs" },
  ]);
  assert.ok(Math.abs((trend.latestKg ?? 0) - 80) < 0.001);
  assert.ok(Math.abs((trend.average7dKg ?? 0) - 80.2002) < 0.001);
  assert.equal(trend.points.at(-1)?.date, "2026-10-08");
  assert.equal(trend.points.find((point) => point.date === "2026-10-02")?.weightKg, Number.NaN);
});

test("weight trend returns an empty result without invented observations", () => {
  assert.deepEqual(buildWeightTrend([]), { points: [], latestKg: null, average7dKg: null, delta30dKg: null });
});

test("30-day delta requires an actual baseline observation at least thirty days earlier", () => {
  const recentOnly = buildWeightTrend([
    { date: "2026-10-01", weight: 80, unit: "kg" },
    { date: "2026-10-11", weight: 79.5, unit: "kg" },
  ]);
  assert.equal(recentOnly.delta30dKg, null);
  const withBaseline = buildWeightTrend([
    { date: "2026-09-01", weight: 81, unit: "kg" },
    { date: "2026-10-11", weight: 79.5, unit: "kg" },
  ]);
  assert.equal(withBaseline.delta30dKg, -1.5);
});

test("weight trend ignores impossible calendar dates without inventing observations", () => {
  const invalid = ["2027-13-01","2026-12-32","2026-00-01","2026-01-00","2026-04-31","2026-02-29","1900-02-29","2100-02-29","2026-2-28","2026/02/28","2026-02-28T00:00:00Z","2026-01-01\n"].map(date => ({date,weight:90,unit:"kg"}));
  assert.deepEqual(buildWeightTrend(invalid), {points:[],latestKg:null,average7dKg:null,delta30dKg:null});
  const trend=buildWeightTrend([{date:"2026-02-27",weight:80,unit:"kg"},{date:"2026-02-28",weight:79,unit:"kg"},...invalid]);
  assert.equal(trend.latestKg,79); assert.equal(trend.average7dKg,79.5); assert.equal(trend.points.length,2);
  for (const date of ["2000-02-29","2024-02-29","2400-02-29"]) {
    assert.deepEqual(buildWeightTrend([{date,weight:75,unit:"kg"}]).points,[{date,weightKg:75,average7dKg:75}]);
  }
});
test("strict date filtering preserves duplicate-day values and trailing windows",()=>{
  const logs=[{date:"2026-01-01",weight:200,unit:"lbs"},{date:"2026-01-31",weight:88,unit:"kg"},{date:"2026-01-31",weight:86,unit:"kg"},{date:"2026-02-02",weight:84,unit:"kg"},{date:"2027-13-01",weight:50,unit:"kg"}];
  const trend=buildWeightTrend(logs,3); assert.equal(trend.points.length,3); assert.deepEqual(trend.points[0],{date:"2026-01-31",weightKg:86,average7dKg:86}); assert.ok(Number.isNaN(trend.points[1].weightKg)); assert.equal(trend.points[1].average7dKg,86); assert.equal(trend.latestKg,84); assert.equal(trend.average7dKg,85); assert.ok(Math.abs(trend.delta30dKg-(84-weightInKg(logs[0])))<1e-9);
});
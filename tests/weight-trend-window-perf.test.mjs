import test from "node:test";
import assert from "node:assert/strict";
import {buildWeightTrend,weightInKg} from "../src/features/weight/weight-trend.ts";
test("long observed history retains exact chronological average for each plotted day",()=>{
 const logs=Array.from({length:1826},(_,i)=>({date:new Date(Date.UTC(2022,0,i+1)).toISOString().slice(0,10),weight:60+(i%37)/10,unit:i%3===0?"lbs":"kg"})).filter((_,i)=>i%5!==0);
 logs.push({date:logs[200].date,weight:77,unit:"kg"});
 const observed=new Map([...logs].sort((a,b)=>a.date.localeCompare(b.date)).map(log=>[log.date,weightInKg(log)]));
 const trend=buildWeightTrend(logs,365);
 assert.equal(trend.points.length,365);
 for(const p of trend.points){
  const start=new Date(p.date+"T00:00:00Z");start.setUTCDate(start.getUTCDate()-6);
  const cutoff=start.toISOString().slice(0,10);
  const values=[...observed].filter(([day])=>day>=cutoff&&day<=p.date).map(([,value])=>value);
  assert.equal(p.average7dKg,values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null);
  assert.ok(Object.is(p.weightKg,observed.get(p.date)??NaN));
 }
});
test("earliest supported calendar year and date-boundary windows remain unchanged",()=>{
 const a=buildWeightTrend([{date:"0000-01-01",weight:80,unit:"kg"},{date:"0000-01-03",weight:76,unit:"kg"}],3);
 assert.equal(a.points.at(-1).average7dKg,78);
 assert.equal(a.average7dKg,null);
 assert.equal(a.delta30dKg,null);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mergeLocalWorkoutActivity } from "../src/features/training/activity.ts";

test("activity server selects workout IDs used to deduplicate local sessions", async () => {
  // Execute the actual server action with an isolated mock DB, no account or network access.
  const source = await readFile(new URL("../src/app/actions/activity-history.ts", import.meta.url), "utf8");
  const stub = `
const getCurrentAccount = async () => ({id:"synthetic"});
const getDatabasePool = () => ({query: async (sql) => {
  if (!sql.includes("daily_workouts as")) return {rows: []};
  const final = sql.slice(sql.lastIndexOf("select d.date"), sql.lastIndexOf("from daily_workouts d"));
  return {rows:[{date:"2025-01-01",count:1,total_volume:500,titles:["Push"],exercise_records:[],
    ...( /\\bd\\.workout_ids\\b/.test(final) ? {workout_ids:["synced-one"]} : {})}]};
}});
`;
  const injected = source
    .replace(/import \{ getCurrentAccount \} from [^;]+;/, "")
    .replace(/import \{ getDatabasePool \} from [^;]+;/, "")
    .replace(/import type \{ DayActivity \} from [^;]+;/, "type DayActivity = any;")
    .replace('"use server";', stub);
  const { stripTypeScriptTypes } = await import("node:module");
  const compiled = stripTypeScriptTypes(injected);
  const {getUserWorkoutHistory} = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));
  const remote = await getUserWorkoutHistory("synthetic",2025);
  assert.deepEqual(remote[0].workoutIds,["synced-one"]);
  const done = {id:"synced-one",name:"Push",status:"completed",completedAt:"2025-01-01T10:00:00Z",exercises:[]};
  const merged = mergeLocalWorkoutActivity(remote,[done],2025);
  assert.equal(merged[0].count,1);
  assert.deepEqual(merged[0].workoutIds,["synced-one"]);
});

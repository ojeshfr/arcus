import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const source = fs.readFileSync(new URL("../src/app/workout/page.tsx", import.meta.url), "utf8");
const ast = ts.createSourceFile("page.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const fn = ast.statements.find(s => ts.isFunctionDeclaration(s) && s.name?.text === "createLockScreenMetadata");
assert.ok(fn);
const js = ts.transpileModule(fn.getText(ast), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const metadata = new Function("formatWeight", `${js}\nreturn createLockScreenMetadata;`)((weight, units) => `${weight} ${units}`);
const exercise = (name, flags) => ({name, targetRepMin: 8, sets: flags.map(completed => ({completed, weight: 30, reps: 10}))});
const calc = (exercises, rest = null, paused = null) => metadata({name: "Synthetic workout", startedAt: new Date(Date.now()-60000).toISOString(), exercises}, rest, paused, "kg");
test("first exercise count stays local to that exercise", () => {
  const v = calc([exercise("A", [false,false,false]),exercise("B", [false,false])]);
  assert.deepEqual([v.exerciseName,v.setNumber,v.totalSets], ["A",1,3]);
});
test("next exercise reports its own set position and total", () => {
  const v = calc([exercise("A", [true,true,true]),exercise("B", [true,false])]);
  assert.deepEqual([v.exerciseName,v.setNumber,v.totalSets], ["B",2,2]);
});
test("first incomplete set is counted by its position, not completed count", () => {
  const v = calc([exercise("A", [false,true,false])]);
  assert.deepEqual([v.exerciseName,v.setNumber,v.totalSets], ["A",1,3]);
});
test("all-complete fallback remains stable", () => {
  const v = calc([exercise("A", [true,true]),exercise("B", [true])]);
  assert.deepEqual([v.exerciseName,v.setNumber,v.totalSets], [null,1,3]);
});
test("rest, weight, rep, and paused status remain intact", () => {
  const v = calc([exercise("A", [true,false])], Date.now()+30000, 17);
  assert.deepEqual([v.weightLabel,v.reps,v.restRemainingSeconds,v.paused],["30 kg",10,17,true]);
});

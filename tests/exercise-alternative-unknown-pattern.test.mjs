import test from "node:test";
import assert from "node:assert/strict";
import { findExerciseAlternatives } from "../src/features/exercises/alternatives.ts";
const source={id:"custom",name:"Custom press",muscle:"Chest",equipment:"Barbell",pattern:"",aliases:[],restSeconds:90};
test("unknown movement patterns do not rank unrelated exercises ahead of real alternatives",()=>{
  const related={...source,id:"bench",name:"Bench Press",pattern:"Horizontal push"};
  const unrelated={...source,id:"squat",name:"Squat",muscle:"Quads",pattern:""};
  const results=findExerciseAlternatives(source,[source,unrelated,related]);
  assert.deepEqual(results.map(r=>r.exercise.id),["bench"]);
  assert.equal(results[0].reason,"Related training option");
});
test("missing candidate pattern does not create a movement-pattern match",()=>{
  const known={...source,pattern:"Horizontal push"};
  const unrelated={...source,id:"unrelated",name:"Unrelated",muscle:"Quads",pattern:" "};
  const results=findExerciseAlternatives(known,[known,unrelated]);
  assert.deepEqual(results,[]);
});
test("same muscle alone with absent movement pattern does not inflate similarity",()=>{
  const known={...source,pattern:"Horizontal push"};
  const unknown={...source,id:"unknown",equipment:"Cable",pattern:""};
  assert.deepEqual(findExerciseAlternatives(known,[known,unknown]),[]);
});
test("valid movement patterns compare case and surrounding whitespace",()=>{
  const known={...source,pattern:"Horizontal push"};
  const related={...source,id:"related",name:"Press",muscle:"Chest",equipment:"Dumbbell",pattern:" horizontal PUSH "};
  const [result]=findExerciseAlternatives(known,[known,related]);
  assert.equal(result.exercise.id,"related");
  assert.equal(result.reason,"Same movement focus and muscle");
});

import test from "node:test";
import assert from "node:assert/strict";
import { exerciseCatalog } from "../src/features/exercises/catalog.ts";
import { filterPickerExercises } from "../src/features/exercises/picker.ts";
const empty = {query:"",muscle:"",equipment:"",collection:"all"};
import { exerciseCategory, exerciseContent } from "../src/features/exercises/content.ts";

test("picker and content normalize muscle and equipment labels across case, whitespace, and Unicode", () => {
  const base = exerciseCatalog[0];
  const custom = [
    { ...base, id: "custom-press", name: "Custom press", muscle: "chest", equipment: "dumbbell", pattern: "push", category: undefined, primaryMuscles: undefined, secondaryMuscles: undefined, instructions: undefined },
    { ...base, id: "custom-dip", name: "Custom dip", muscle: " triceps ", equipment: "Bodyweight", pattern: "push", category: undefined, primaryMuscles: undefined, secondaryMuscles: undefined, instructions: undefined },
    { ...base, id: "custom-row", name: "Custom row", muscle: " upper\u00a0\u00a0back ", equipment: "Cable", pattern: "pull", category: undefined, primaryMuscles: undefined, secondaryMuscles: undefined, instructions: undefined },
    { ...base, id: "custom-raise", name: "Custom raise", muscle: "E\u0301paule", equipment: "Halte\u0300re", pattern: "isolation", category: undefined, primaryMuscles: undefined, secondaryMuscles: undefined, instructions: undefined },
    { ...base, id: "custom-obliques", name: "Custom twist", muscle: " obliques ", equipment: "Cable", pattern: "rotation", category: undefined, primaryMuscles: undefined, secondaryMuscles: undefined, instructions: undefined },
  ];

  assert.deepEqual(
    filterPickerExercises(custom, [], { ...empty, muscle: "Chest", equipment: "Dumbbell" }).map(e => e.id),
    ["custom-press"],
  );
  // Verifies custom-dip still matches "Triceps" via normalized primary after duplicate secondary removal
  assert.deepEqual(
    filterPickerExercises(custom, [], { ...empty, muscle: "Triceps" }).map(e => e.id),
    ["custom-dip", "custom-press"],
  );
  assert.deepEqual(
    filterPickerExercises(custom, [], { ...empty, muscle: "Upper back" }).map(e => e.id),
    ["custom-row"],
  );
  assert.deepEqual(
    filterPickerExercises(custom, [], { ...empty, muscle: "\u00C9paule", equipment: "Halt\u00E8re" }).map(e => e.id),
    ["custom-raise"],
  );
  assert.equal(
    filterPickerExercises(custom, [], { ...empty, muscle: "   ", equipment: " \t " }).length,
    custom.length,
  );
  assert.deepEqual(exerciseContent(custom[1]).secondary, ["Front delts"]);
  assert.equal(exerciseCategory(custom[1]), "Triceps");
  assert.equal(exerciseCategory(custom[2]), "Back");
  assert.equal(exerciseCategory(custom[4]), "Abs");
});

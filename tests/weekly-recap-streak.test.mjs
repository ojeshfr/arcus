import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";

async function loadRecaps() {
  const model = new URL("../src/features/workouts/model.ts", import.meta.url).href;
  const logic = new URL("../src/features/training/logic.ts", import.meta.url).href;
  const source = await readFile(new URL("../src/features/analytics/recaps.ts", import.meta.url), "utf8");
  const injected = source
    .replace(/import \{ listRecaps,saveRecap \} from [^;]+;/, "let stored = []; let workouts = []; export const saves = []; export function setFixture(w, s) { workouts = w; stored = s; saves.length = 0; } const listRecaps = async () => stored; const saveRecap = async row => { saves.push(row); };")
    .replace(/import \{ getCompletedWorkouts \} from [^;]+;/, "const getCompletedWorkouts = async () => workouts;")
    .replace('"@/features/workouts/model"', JSON.stringify(model))
    .replace('"@/features/training/logic"', JSON.stringify(logic))
    .replace(/import type \{ ProfilePreferences \} from [^;]+;/, "type ProfilePreferences = { weekStart: 'monday' | 'sunday' };")
    .replace("export async function generateRecaps", "const Date = class extends globalThis.Date { constructor(...args) { if (args.length === 0) super(2027, 0, 1, 12); else super(...args); } }; export async function generateRecaps");
  return import("data:text/javascript;base64," + Buffer.from(stripTypeScriptTypes(injected)).toString("base64"));
}

const session = day => ({ id: `workout-${day}`, name: "Synthetic session", status: "completed", completedAt: new Date(2026, 11, day, 12).toISOString(), exercises: [] });
const preferences = { weekStart: "monday" };
const weekId = "week-monday-2026-12-21";

test("recap refreshes when a synced preceding day changes the stored streak", async () => {
  const app = await loadRecaps();
  const week = Array.from({length: 7}, (_, index) => session(21 + index));
  app.setFixture(week, []);
  const original = (await app.generateRecaps(preferences)).find(row => row.id === weekId);
  assert.equal(original.streak, 7);
  app.setFixture([session(20), ...week], [original]);
  const created = await app.generateRecaps(preferences);
  const refreshed = app.saves.find(row => row.id === weekId);
  assert.ok(refreshed, "streak-only change must refresh stored recap");
  assert.equal(refreshed.streak, 8);
  assert.equal(refreshed.sessions, original.sessions);
  assert.equal(refreshed.volume, original.volume);
  assert.equal(refreshed.records, original.records);
  assert.equal(created.some(row => row.id === weekId), false);
  assert.equal(refreshed.syncStatus, "pending");
  app.setFixture(week, [refreshed]);
  await app.generateRecaps(preferences);
  assert.equal(app.saves.find(row => row.id === weekId)?.streak, 7);
  app.setFixture(week, [original]);
  assert.deepEqual(await app.generateRecaps(preferences), []);
  assert.deepEqual(app.saves, []);
});

import test from "node:test";
import assert from "node:assert/strict";
import { ACTIVE_DRAFT_KEY, readActiveDraft, writeActiveDraft, clearActiveDraft, selectActiveDraft } from "../src/features/workouts/draft-backup.ts";
import { createWorkout } from "../src/features/workouts/model.ts";

function storage() { const items = new Map(); return { getItem:key=>items.get(key)??null, setItem:(key,value)=>items.set(key,value), removeItem:key=>items.delete(key) }; }
function workout(id="draft-one",updatedAt="2026-10-08T05:15:00.000Z") { return {...createWorkout(),id,updatedAt,notes:"Latest edit",restUntil:"2026-10-08T05:17:00.000Z",exercises:[{id:"bench",exerciseId:"bench",name:"Bench",muscle:"Chest",equipment:"Barbell",restSeconds:90,sets:[{id:"s1",index:0,weight:72.5,reps:8,rpe:null,completed:false,completedAt:null,setType:"drop",previousWeight:70,previousReps:9}]}]}; }

test("active draft writes synchronously and preserves measurements, set tags and rest time", () => {
  const store=storage(),draft=workout();
  assert.equal(writeActiveDraft(draft,store),true);
  assert.deepEqual(readActiveDraft(store),draft);
  const latest={...draft,name:"Leg day",notes:"Changed immediately before refresh"};
  writeActiveDraft(latest,store);
  assert.deepEqual(readActiveDraft(store),latest);
});
test("malformed, unsupported, oversized and completed backups are ignored", () => {
  const store=storage();
  for(const text of ["bad JSON","null",JSON.stringify({version:2,workout:workout()}),JSON.stringify({version:1,workout:{...workout(),status:"completed"}}),JSON.stringify({version:1,workout:{...workout(),exercises:[{bad:true}]}}),"x".repeat(900200)]) {
    store.setItem(ACTIVE_DRAFT_KEY,text); assert.equal(readActiveDraft(store),null);
  }
  assert.equal(writeActiveDraft({...workout(),status:"completed"},store),false);
});
test("uses the documented recovery key and ignores sessions older than 18 hours", () => {
  const store=storage(), stale={...workout(),startedAt:new Date(Date.now()-19*60*60*1000).toISOString()};
  assert.equal(ACTIVE_DRAFT_KEY,"arcus_active_workout_draft");
  writeActiveDraft(stale,store);
  assert.equal(readActiveDraft(store),null);
  assert.equal(store.getItem(ACTIVE_DRAFT_KEY),null);
});
test("quota and denied-storage failures never prevent the primary IndexedDB save", () => {
  const store={getItem(){throw Error("Blocked");},setItem(){throw Error("Quota");},removeItem(){throw Error("Blocked");}};
  assert.equal(writeActiveDraft(workout(),store),false);
  assert.equal(readActiveDraft(store),null);
  assert.doesNotThrow(()=>clearActiveDraft("draft-one",store));
});
test("completion clears only its own backup and never another active session", () => {
  const store=storage();writeActiveDraft(workout("other-draft"),store);
  clearActiveDraft("draft-one",store);assert.equal(readActiveDraft(store).id,"other-draft");
  clearActiveDraft("other-draft",store);assert.equal(readActiveDraft(store),null);
});
test("recovery chooses newest draft and never resurrects a finished workout", () => {
  const old=workout(),latest={...old,updatedAt:"2026-10-08T05:16:00.000Z",notes:"Newest"};
  assert.equal(selectActiveDraft(old,latest,old),latest);
  assert.equal(selectActiveDraft(latest,old,latest),latest);
  assert.equal(selectActiveDraft(null,latest,null),latest);
  assert.equal(selectActiveDraft(null,old,{...latest,status:"completed"}),null);
  const other=workout("other-draft","2026-10-08T05:17:00.000Z");
  assert.equal(selectActiveDraft(other,old,old),other);
});


test("clearing a legacy-only active draft removes its own stored backup", () => {
  const store = storage();
  const legacyKey = "arcus-active-workout-v1";
  store.setItem(legacyKey, JSON.stringify({version: 1, workout: workout("legacy")}));
  assert.equal(readActiveDraft(store).id, "legacy");
  clearActiveDraft("different", store);
  assert.equal(readActiveDraft(store).id, "legacy");
  clearActiveDraft("legacy", store);
  assert.equal(readActiveDraft(store), null);
  assert.equal(store.getItem(legacyKey), null);
});

test("clearing one draft preserves a different active draft in either storage key", () => {
  const legacyKey = "arcus-active-workout-v1";
  const store = storage();
  store.setItem(ACTIVE_DRAFT_KEY, JSON.stringify({version:1,workout:workout("current")}));
  store.setItem(legacyKey, JSON.stringify({version:1,workout:workout("legacy")}));
  clearActiveDraft("legacy", store);
  assert.equal(readActiveDraft(store).id, "current");
  assert.equal(store.getItem(legacyKey), null);
  store.setItem(legacyKey, JSON.stringify({version:1,workout:workout("legacy")}));
  clearActiveDraft("current", store);
  assert.equal(readActiveDraft(store).id, "legacy");
});


test("matching duplicates are cleared independently and malformed records never clear another id", () => {
  const legacyKey = "arcus-active-workout-v1";
  const store = storage();
  const encoded = JSON.stringify({version:1,workout:workout("matching")});
  store.setItem(ACTIVE_DRAFT_KEY, encoded);
  store.setItem(legacyKey, encoded);
  clearActiveDraft("matching", store);
  assert.equal(store.getItem(ACTIVE_DRAFT_KEY), null);
  assert.equal(store.getItem(legacyKey), null);
  store.setItem(ACTIVE_DRAFT_KEY, "malformed");
  store.setItem(legacyKey, JSON.stringify({version:1,workout:workout("other")}));
  clearActiveDraft("matching", store);
  assert.equal(store.getItem(ACTIVE_DRAFT_KEY), "malformed");
  assert.ok(store.getItem(legacyKey));
});

test("a storage error on the current key does not prevent legacy cleanup", () => {
  const legacyKey = "arcus-active-workout-v1";
  const store = storage();
  store.setItem(legacyKey, JSON.stringify({version:1,workout:workout("matching")}));
  const original = store.getItem;
  store.getItem = key => { if(key === ACTIVE_DRAFT_KEY) throw new Error("Blocked"); return original(key); };
  assert.doesNotThrow(() => clearActiveDraft("matching", store));
  assert.equal(store.getItem(legacyKey), null);
});


test("stale or malformed current backup cannot erase or hide a valid legacy draft", () => {
  const key = "arcus-active-workout-v1";
  const current = {...workout("stale"),startedAt:new Date(Date.now()-19*60*60*1000).toISOString()};
  for(const bad of [JSON.stringify({version:1,workout:current}),"{bad",JSON.stringify({version:2,workout:workout("invalid")})]){
    const store=storage();
    store.setItem(ACTIVE_DRAFT_KEY,bad);
    store.setItem(key,JSON.stringify({version:1,workout:workout("valid")}));
    assert.equal(readActiveDraft(store)?.id,"valid");
    assert.ok(store.getItem(key));
  }
});

test("draft read still prefers a valid current backup and isolates key read errors", () => {
  const key="arcus-active-workout-v1";
  const store=storage();
  store.setItem(ACTIVE_DRAFT_KEY,JSON.stringify({version:1,workout:workout("current")}));
  store.setItem(key,JSON.stringify({version:1,workout:workout("valid")}));
  assert.equal(readActiveDraft(store)?.id,"current");
  const read=store.getItem;
  store.getItem=k=>{if(k===ACTIVE_DRAFT_KEY)throw Error("Blocked");return read(k);};
  assert.equal(readActiveDraft(store)?.id,"valid");
});


test("completed current record is terminal, and stale deletion failure allows fallback", () => {
  const key="arcus-active-workout-v1", store=storage();
  const item=workout("same");
  store.setItem(key,JSON.stringify({version:1,workout:item}));
  store.setItem(ACTIVE_DRAFT_KEY,JSON.stringify({version:1,workout:{...item,status:"completed"}}));
  assert.equal(readActiveDraft(store),null);
  assert.ok(store.getItem(key));
  store.setItem(ACTIVE_DRAFT_KEY,JSON.stringify({version:1,workout:{...item,id:"stale",startedAt:new Date(Date.now()-19*60*60*1000).toISOString()}}));
  store.removeItem=()=>{throw Error("Blocked");};
  assert.equal(readActiveDraft(store)?.id,"same");
});

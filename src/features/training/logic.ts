import { parsePrDate } from "../analytics/pr-date.ts";
import { isCardioExercise, type WorkoutExercise, type WorkoutRecord } from "../workouts/model.ts";
import type { ProgressionRule, TrainingGoal, UserProfile, Units } from "../profile/model.ts";
import { calculatePlates as calculatePlateBreakdown } from "../../lib/plate-calculator.ts";

export const KG_PER_LB = 0.45359237;
export const weightUnit = (units: Units) => units === "imperial" ? "lb" : "kg";
export const toDisplayWeight = (kg: number, units: Units) => units === "imperial" ? kg / KG_PER_LB : kg;
export const fromDisplayWeight = (value: number, units: Units) => units === "imperial" ? value * KG_PER_LB : value;
export const formatWeight = (kg: number, units: Units, digits = 1) => `${Number(toDisplayWeight(kg, units).toFixed(digits)).toLocaleString()} ${weightUnit(units)}`;
export const formatLoadReason=(text:string,units:Units)=>text.replace(/(-?\d+(?:\.\d+)?) kg\b/g,(_match,value:string)=>formatWeight(Number(value),units));
export function dateKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
export function weekStartDate(date: Date, weekStart: "monday" | "sunday" = "monday") {
  const start = new Date(date); start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (weekStart === "sunday" ? start.getDay() : (start.getDay() + 6) % 7));
  return start;
}
export function consistency(workouts: WorkoutRecord[], now = new Date(), weekStart: "monday" | "sunday" = "monday") {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) return { streak: 0, weeklyStreak: 0, lastSeven: 0, thisWeek: 0 };
  const days = new Set(workouts.flatMap((w) => {
    if (w.status !== "completed" || !w.completedAt) return [];
    const ts = parsePrDate(w.completedAt);
    return ts != null && Number.isFinite(ts) && ts <= nowMs ? [dateKey(new Date(ts))] : [];
  }));
  const cursor = new Date(now); cursor.setHours(0, 0, 0, 0);
  if (!days.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dateKey(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }
  const start = weekStartDate(now, weekStart);
  let lastSeven = 0, thisWeek = 0;
  for (let offset = 0; offset < 7; offset++) {
    const day = new Date(now); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - offset);
    if (days.has(dateKey(day))) { lastSeven++; if (day >= start) thisWeek++; }
  }
  let weeklyStreak = 0;
  for (let offset = 0; offset < 52; offset++) {
    const week = new Date(start); week.setDate(week.getDate() - offset * 7);
    const hasWorkout = Array.from({ length: 7 }, (_, i) => { const day = new Date(week); day.setDate(day.getDate() + i); return days.has(dateKey(day)); }).some(Boolean);
    if (!hasWorkout) { if (offset === 0) continue; break; }
    weeklyStreak++;
  }
  return { streak, weeklyStreak, lastSeven, thisWeek };
}
export function nextLoad(history: WorkoutExercise[], rule: ProgressionRule) {
  const num=(n:unknown,integer=false):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&(!integer||Number.isInteger(n));
  const working = (e: WorkoutExercise) => Array.from(e.sets).filter((s) => s?.setType !== "warmup");
  const okSet=(s:WorkoutExercise["sets"][number])=>s!=null&&typeof s==="object"&&typeof s.completed==="boolean"&&(s.weight===null||num(s.weight))&&(s.reps==null?!s.completed:num(s.reps,true));
  const previous = history[0];
  const sets = previous ? working(previous) : [];
  const complete = sets.filter((s) => okSet(s)&&s.completed&&num(s.weight)&&num(s.reps,true));
  const load = complete.length ? Math.max(...complete.map(s=>s.weight as number)) : null;
  const priorReps=complete.find(s=>num(s.reps,true)&&s.reps>0)?.reps;
  const reps=num(rule.repMin,true)&&rule.repMin>0?rule.repMin:(priorReps??1);
  const hold=()=>({load,reps,change:0});
  if(load===null||rule.type==="none"||sets.some(s=>!okSet(s)))return hold();
  if((rule.type!=="linear"&&rule.type!=="double")||!num(rule.repMin,true)||rule.repMin<=0||!num(rule.repMax,true)||rule.repMax<rule.repMin||!num(rule.increment)||!num(rule.deloadAfterFails,true)||!num(rule.deloadPercent)||rule.deloadPercent>100)return hold();
  const failure=(e:WorkoutExercise)=>{const ws=working(e);return ws.length>0&&ws.every(okSet)&&ws.some(s=>!s.completed||(num(s.reps,true)&&s.reps<rule.repMin));};
  if (rule.deloadAfterFails > 0 && history.length >= rule.deloadAfterFails && history.slice(0, rule.deloadAfterFails).every(failure)) {
    const deload = Math.round(load * (1 - rule.deloadPercent / 100) * 100) / 100;
    if(num(deload))return { load: deload, reps: rule.repMin, change: deload - load };
  }
  const target = rule.type === "linear" ? rule.repMin : rule.repMax;
  if(sets.length>0&&sets.every(s=>s.completed&&num(s.reps,true)&&s.reps>=target)&&num(load+rule.increment))return {load:load+rule.increment,reps:rule.repMin,change:rule.increment};
  return { load, reps: priorReps ?? rule.repMin, change: 0 };
}
export function groupRoundComplete(exercises: WorkoutExercise[], exerciseId: string, setId: string) {
  const exercise = exercises.find((e) => e.id === exerciseId);
  const set = exercise?.sets.find((s) => s.id === setId);
  if (!exercise || !set) return false;
  if (!exercise.groupId || set.setType === "warmup") return true;
  const round = exercise.sets.filter((s) => s.setType !== "warmup").findIndex((s) => s.id === setId);
  const group = exercises.filter((e) => e.groupId === exercise.groupId);
  // Different set counts still permit a rest after every remaining exercise's round.
  return group.every((e) => { const sets = e.sets.filter((s) => s.setType !== "warmup"); return !sets[round] || sets[round].completed; });
}
export type TypedRecord = { id: string; exerciseId: string; exerciseName: string; type: "1rm" | "estimated_1rm" | "volume"; value: number; date: string; workoutId: string };
export function detectRecords(workouts: WorkoutRecord[]): TypedRecord[] {
  const best = new Map<string, number>(); const result: TypedRecord[] = [];
  const now = Date.now();
  const valid = workouts
    .filter((w) => w.status === "completed")
    .map((workout) => ({ workout, date: workout.completedAt ?? workout.startedAt }))
    .map((e) => ({ ...e, ts: parsePrDate(e.date) }))
    .filter((e): e is { workout: WorkoutRecord; date: string; ts: number } => e.ts !== null && e.ts <= now)
    .sort((a, b) => a.ts - b.ts);
  for (const { workout, date } of valid) {
    const byExercise = new Map<string, { name: string; single: number; estimated: number; volume: number }>();
    for (const exercise of workout.exercises) {
      if (isCardioExercise(exercise)) continue;
      const values = byExercise.get(exercise.exerciseId) ?? { name: exercise.name, single: 0, estimated: 0, volume: 0 };
      for (const set of exercise.sets) {
        const { weight, reps } = set;
        if (!set.completed || set.setType === "warmup" || typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0 || typeof reps !== "number" || !Number.isInteger(reps) || reps <= 0) continue;
        if (reps === 1) values.single = Math.max(values.single, weight);
        if (reps > 1 && reps <= 12) { const est = weight * (1 + reps / 30); if (Number.isFinite(est)) values.estimated = Math.max(values.estimated, est); }
        const next = values.volume + weight * reps;
        if (Number.isFinite(next)) values.volume = next;
      }
      byExercise.set(exercise.exerciseId, values);
    }
    for (const [exerciseId, value] of byExercise) for (const [type, score] of [["1rm", value.single], ["estimated_1rm", value.estimated], ["volume", value.volume]] as const) {
      const key = `${exerciseId}:${type}`;
      if (Number.isFinite(score) && score > (best.get(key) ?? 0)) { best.set(key, score); result.push({ id: `${workout.id}:${key}`, exerciseId, exerciseName: value.name, type, value: score, date, workoutId: workout.id }); }
    }
  }
  return result.reverse();
}
export function goalProgress(goal: TrainingGoal, profile: UserProfile | null, workouts: WorkoutRecord[], now = new Date()) {
  const pos = (n: unknown): n is number => typeof n==="number" && Number.isFinite(n) && n>0;
  const posInt = (n: unknown): n is number => pos(n) && Number.isInteger(n);
  const clamp = (n: number) => Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
  if (goal.type==="bodyweight") {
    const rw = profile?.bodyMetrics?.weight;
    const value = pos(rw) ? rw : 0, start = goal.startValue ?? value, t = goal.targetValue;
    if (!value || !pos(t) || !pos(start)) return { value, percent: 0 };
    return { value, percent: clamp(start===t ? (value===t ? 100 : 0) : (value-start)/(t-start)*100) };
  }
  const reps = goal.targetReps ?? 1, nowMs = now.getTime();
  if (!goal.exerciseId || !posInt(reps) || !Number.isFinite(nowMs)) return { value: 0, percent: 0 };
  let value = 0;
  for (const w of workouts) {
    if (w?.status!=="completed") continue;
    const ts = parsePrDate(w.completedAt ?? w.startedAt);
    if (ts===null || ts>nowMs) continue;
    for (const e of w.exercises) {
      if (e?.exerciseId!==goal.exerciseId || isCardioExercise(e)) continue;
      for (const s of e.sets) if(s?.completed && s.setType!=="warmup" && pos(s.weight) && posInt(s.reps) && s.reps>=reps) value=Math.max(value,s.weight);
    }
  }
  return { value, percent: pos(goal.targetValue) ? clamp(value/goal.targetValue*100) : 0 };
}
export function oneRepMaxes(weight: number, reps: number) {
  if (!Number.isFinite(weight) || weight <= 0 || !Number.isInteger(reps) || reps < 1 || reps > 12) return null;
  const epley = reps === 1 ? weight : weight * (1 + reps / 30);
  const brzycki = reps === 1 ? weight : weight * 36 / (37 - reps);
  const lombardi = weight * Math.pow(reps, .1);
  return { epley, brzycki, lombardi, average: (epley + brzycki + lombardi) / 3 };
}
/** Compatibility adapter for existing training tools; the canonical algorithm lives in lib/plate-calculator. */
export function calculatePlates(target: number, bar: number, units: Units) {
  const result = calculatePlateBreakdown(target, bar, units === "metric" ? "kg" : "lbs");
  const plates = result.platesPerSide.flatMap(({ weight, count }) => Array.from({ length: count }, () => weight));
  return { plates, achieved: result.achievableWeight, remainder: Math.max(0, target - result.achievableWeight) };
}

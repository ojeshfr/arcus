import { findColumn } from "./mapper.ts";
import { normalizeLabel } from "./normalizer.ts";
import type { HevyRow, ImportIssue } from "./types.ts";

function parseNumber(value: string | undefined) {
  if (!value?.trim()) return null;
  const parsed = Number(value.replace(",", ".").replace(/[^\d.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

type MeasurementUnit = "kg" | "lb";
function parseStrictMeasurement(value: string | undefined, allowUnits = false, integerOnly = false): {value: number; unit: MeasurementUnit | null} | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const match = /^(\d+(?:[.,]\d+)?|[.,]\d+)(?:\s*(kg|lbs?))?$/i.exec(trimmed);
  if (!match) return null;
  const rawUnit = match[2]?.toLowerCase();
  if (rawUnit && !allowUnits) return null;
  const parsed = Number(match[1].replace(",", "."));
  if (!Number.isFinite(parsed) || parsed < 0 || (integerOnly && !Number.isSafeInteger(parsed))) return null;
  return {value: parsed, unit: rawUnit ? (rawUnit === "kg" ? "kg" : "lb") : null};
}

const DURATION_NUMBER = String.raw`(?:\d+(?:[.,]\d+)?|[.,]\d+)`;
const DURATION_TEXT = new RegExp(String.raw`^(?:(${DURATION_NUMBER})\s*h(?:ours?|rs?)?(?:\s*,\s+|\s+|(?=\d)|$))?(?:(${DURATION_NUMBER})\s*m(?:in(?:utes?|s)?)?(?:\s*,\s+|\s+|(?=\d)|$))?(?:(${DURATION_NUMBER})\s*s(?:ec(?:onds?|s)?)?)?$`, "i");
function parseWorkoutDuration(value: string): number | null {
  const text = value.trim();
  if (text.includes(":")) {
    const hms = /^(\d+):(\d{2}):(\d{2})$/.exec(text);
    const ms = /^(\d+):(\d{2})$/.exec(text);
    if (hms && Number(hms[2]) < 60 && Number(hms[3]) < 60) return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
    if (ms && Number(ms[2]) < 60) return Number(ms[1]) * 60 + Number(ms[2]);
    return null;
  }
  const units = DURATION_TEXT.exec(text);
  if (units && units.slice(1).some((part) => part !== undefined)) {
    const number = (part: string | undefined) => Number((part ?? "0").replace(",", "."));
    return number(units[1]) * 3600 + number(units[2]) * 60 + number(units[3]);
  }
  const amount = parseStrictMeasurement(text)?.value;
  return amount === undefined ? null : amount * (amount < 600 ? 60 : 1);
}

function parseDate(value: string | undefined) {
  if (!value?.trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function mapRow(row: Record<string, string>, headers: string[], rowNumber: number): { row: HevyRow | null; issues: ImportIssue[] } {
  const issues: ImportIssue[] = [];
  const value = (field: Parameters<typeof findColumn>[1]) => { const column = findColumn(headers, field); return column ? row[column] : undefined; };
  const exerciseName = value("exerciseName")?.trim() ?? "";
  const startedAt = parseDate(value("date"));
  if (!exerciseName) issues.push({ rowNumber, issue: "Missing exercise name.", severity: "error" });
  if (!startedAt) issues.push({ rowNumber, issue: "Invalid or missing workout date.", severity: "error" });
  const weightColumn = findColumn(headers, "weight");
  const weightColumnKey = weightColumn ? normalizeLabel(weightColumn) : "";
  const headerUnit = weightColumnKey.includes("lb") ? "lb" : weightColumnKey.includes("kg") ? "kg" : "unknown";
  const rawWeight = weightColumn ? row[weightColumn] : undefined;
  const parsedWeight = parseStrictMeasurement(rawWeight, true);
  const weight = parsedWeight?.value ?? null;
  if (rawWeight?.trim() && parsedWeight === null) issues.push({ rowNumber, issue: "Invalid weight.", severity: "error" });
  else if (parsedWeight?.unit && headerUnit !== "unknown" && parsedWeight.unit !== headerUnit) issues.push({ rowNumber, issue: "Invalid weight: unit conflicts with header.", severity: "error" });
  const unit = parsedWeight?.unit ?? headerUnit;
  const rawReps = value("reps");
  const parsedReps = parseStrictMeasurement(rawReps, false, true);
  const reps = parsedReps?.value ?? null;
  if (rawReps?.trim() && parsedReps === null) issues.push({ rowNumber, issue: "Invalid reps.", severity: "error" });
  const workoutName = value("workoutName")?.trim() || "Imported workout";
  const rawWorkoutDuration = value("duration")?.trim();
  const rawSeconds = value("durationSec")?.trim() || value("seconds")?.trim();
  const durationSeconds = rawWorkoutDuration ? parseWorkoutDuration(rawWorkoutDuration) : (rawSeconds ? parseStrictMeasurement(rawSeconds)?.value ?? null : null);
  if ((rawWorkoutDuration || rawSeconds) && (durationSeconds === null || !Number.isFinite(durationSeconds) || (startedAt !== null && !Number.isFinite(new Date(Date.parse(startedAt) + durationSeconds * 1000).getTime())))) {
    issues.push({ rowNumber, issue: "Invalid workout duration.", severity: "error" });
  }
  const rawRpe = value("rpe");
  const parsedRpe = parseStrictMeasurement(rawRpe);
  const rpe = parsedRpe?.value ?? null;
  if (rawRpe?.trim() && parsedRpe === null) issues.push({ rowNumber, issue: "Invalid RPE.", severity: "error" });
  else if (rpe !== null && (rpe < 0 || rpe > 10)) issues.push({ rowNumber, issue: "RPE must be between 0 and 10.", severity: "error" });
  const rawRir = value("rir")?.trim();
  const rir = rawRir && /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(rawRir) ? Number(rawRir.replace(",", ".")) : null;
  if (rawRir && (rir === null || !Number.isFinite(rir))) issues.push({ rowNumber, issue: "Invalid RIR.", severity: "error" });
  else if (rir !== null && (rir < 0 || rir > 5)) issues.push({ rowNumber, issue: "RIR must be between 0 and 5.", severity: "error" });
  if (!startedAt || !exerciseName || issues.some((item) => item.severity === "error")) return { row: null, issues };
  return { row: { rowNumber, workoutName, startedAt, durationSeconds, exerciseName, setIndex: Math.max(0, Math.floor(parseNumber(value("setIndex")) ?? 0)), weight, reps, rpe, rir, notes: value("notes")?.trim() ?? "", workoutNotes: value("workoutNotes")?.trim() ?? "", unit }, issues };
}

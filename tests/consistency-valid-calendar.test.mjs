import test from 'node:test';
import assert from 'node:assert/strict';
import {consistency} from '../src/features/training/logic.ts';
process.env.TZ='UTC';const now=new Date('2026-03-02T12:00:00Z');const w=(completedAt,status='completed')=>({completedAt,status});
test('invalid calendar date does not inflate workout streak',()=>{const rows=[w('2026-02-30T10:00:00Z'),w('2026-03-02T15:00:00Z'),w('2026-03-01T10:00:00Z'),w('2026-03-01T18:00:00Z')];assert.deepEqual(consistency(rows,now,'monday'),{streak:1,weeklyStreak:1,lastSeven:1,thisWeek:0});assert.deepEqual(consistency(rows,now,'sunday'),{streak:1,weeklyStreak:1,lastSeven:1,thisWeek:1});});
test('valid timestamps, cutoff and invalid now remain deterministic',()=>{assert.deepEqual(consistency([w('2026-03-02T12:00:00Z'),w('2026-03-01T10:00:00Z','active'),w('2026-02-29T10:00:00Z')],now),{streak:1,weeklyStreak:1,lastSeven:1,thisWeek:1});assert.deepEqual(consistency([w('2026-03-01T10:00:00Z')],new Date(NaN)),{streak:0,weeklyStreak:0,lastSeven:0,thisWeek:0});});

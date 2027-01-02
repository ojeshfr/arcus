import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeNumericDraft,
  reconcileNumericDraft,
  numericInputError,
} from "../src/features/training/numeric-input.ts";

test("normalizeNumericDraft preserves decimal-comma and strict rejection contract", () => {
  assert.equal(normalizeNumericDraft("82,5"), "82.5");
  assert.equal(normalizeNumericDraft(" 1,25 "), "1.25");
  assert.equal(normalizeNumericDraft("82,"), "82.");
  assert.equal(normalizeNumericDraft(",5"), ".5");
  assert.equal(normalizeNumericDraft("82,5", true), null);
  assert.equal(normalizeNumericDraft("1,2,3"), null);
  assert.equal(normalizeNumericDraft("1,234.5"), null);
  assert.equal(normalizeNumericDraft("1.234,5"), null);
  assert.equal(normalizeNumericDraft("-5"), null);
  assert.equal(normalizeNumericDraft("1e2"), null);
  assert.equal(normalizeNumericDraft(""), "");
  assert.equal(normalizeNumericDraft("   "), "");
});

test("reconcileNumericDraft handles locale commas, whitespace, and non-contract values", () => {
  assert.equal(reconcileNumericDraft("82.50", "82.5", true), "82.50");
  assert.equal(reconcileNumericDraft("82.", "82", true), "82.");
  assert.equal(reconcileNumericDraft("082.5", "82.5", true), "082.5");
  assert.equal(reconcileNumericDraft("82,5", "82.5", true), "82,5");
  assert.equal(reconcileNumericDraft("82,", "82", true), "82,");
  assert.equal(reconcileNumericDraft(",5", "0.5", true), ",5");
  assert.equal(reconcileNumericDraft("82.5", "85", true), null);
  assert.equal(reconcileNumericDraft("82.5", "82.5", false), null);
  assert.equal(reconcileNumericDraft(null, "82.5", true), null);
  assert.equal(reconcileNumericDraft("", "0", true), null);
  assert.equal(reconcileNumericDraft("", "", true), "");
  assert.equal(reconcileNumericDraft("   ", "0", true), null);
  assert.equal(reconcileNumericDraft("0", "   ", true), null);
  assert.equal(reconcileNumericDraft("1e2", "100", true), null);
  assert.equal(reconcileNumericDraft("0x10", "16", true), null);
  assert.equal(reconcileNumericDraft("-0", "0", true), null);
  assert.equal(
    reconcileNumericDraft("1" + "0".repeat(309), "1" + "0".repeat(310), true),
    null,
  );
});

test("numericInputError rejects whitespace, reports whole-number errors, and ignores empty bounds", () => {
  assert.equal(numericInputError(""), null);
  assert.equal(numericInputError("   "), "Enter a valid number.");
  assert.equal(numericInputError("\t\n"), "Enter a valid number.");
  assert.equal(numericInputError("   ", { integer: true }), "Enter a valid number.");
  assert.equal(numericInputError("   ", { min: 1 }), "Enter a valid number.");
  assert.equal(numericInputError("   ", { max: 100 }), "Enter a valid number.");
  assert.equal(numericInputError("."), "Enter a valid number.");
  assert.equal(numericInputError(","), "Enter a valid number.");
  assert.equal(numericInputError("1" + "0".repeat(309)), "Enter a valid number.");

  assert.equal(numericInputError("12", { integer: true, min: 1, max: 200 }), null);
  assert.equal(numericInputError("12.5", { integer: true }), "Enter a whole number.");
  assert.equal(numericInputError("12,5", { integer: true }), "Enter a whole number.");
  assert.equal(numericInputError("12.0", { integer: true }), "Enter a whole number.");
  assert.equal(numericInputError("12.", { integer: true }), "Enter a whole number.");
  assert.equal(numericInputError(".5", { integer: true }), "Enter a whole number.");
  assert.equal(numericInputError("abc", { integer: true }), "Enter a valid number.");

  assert.equal(numericInputError("82,5", { min: "0.5", max: "500" }), null);
  assert.equal(numericInputError("0,25", { min: "0.5" }), "Use 0.5 or more.");
  assert.equal(numericInputError("5", { min: "", max: "" }), null);
  assert.equal(numericInputError("5", { max: 0 }), "Use 0 or less.");
  assert.equal(numericInputError("10."), null);
  assert.equal(numericInputError(".5"), null);
});

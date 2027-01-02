export function normalizeNumericDraft(text: string, integer = false): string | null {
  const normalized = text.trim().replace(",", ".");
  return (integer ? /^\d*$/ : /^\d*(?:\.\d*)?$/).test(normalized) ? normalized : null;
}

function parseNumericDraft(text: string): number {
  const normalized = normalizeNumericDraft(text);
  return normalized === null || normalized === "" || normalized === "." ? NaN : Number(normalized);
}

export function reconcileNumericDraft(draft: string | null, canonical: string, focused: boolean): string | null {
  if (focused && draft !== null) {
    if (draft === canonical) return draft;
    const draftValue = parseNumericDraft(draft);
    const canonicalValue = parseNumericDraft(canonical);
    if (Number.isFinite(draftValue) && draftValue === canonicalValue) return draft;
  }
  return null;
}

export function numericInputError(text: string, options: { integer?: boolean; min?: string | number; max?: string | number } = {}): string | null {
  if (text === "") return null; // Native required validation handles empty fields.
  const normalized = normalizeNumericDraft(text);
  if (normalized === null || normalized === "" || normalized === ".") return "Enter a valid number.";
  const value = Number(normalized);
  if (!Number.isFinite(value)) return "Enter a valid number.";
  if (options.integer && normalized.includes(".")) return "Enter a whole number.";
  if (options.min !== undefined && options.min !== "" && value < Number(options.min)) return `Use ${options.min} or more.`;
  if (options.max !== undefined && options.max !== "" && value > Number(options.max)) return `Use ${options.max} or less.`;
  return null;
}

export function normalizeLabel(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export function normalizeExerciseName(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").normalize("NFC").replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").replace(/(?:^|\s)\p{M}+/gu, " ").trim().replace(/\s+/g, " ");
}

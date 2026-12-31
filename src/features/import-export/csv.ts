export type CsvTable = { headers: string[]; rows: Record<string, string>[]; rowNumbers: number[] };

export function parseCsv(input: string, options: { maxRows?: number; maxColumns?: number } = {}): CsvTable {
  const maxRows = options.maxRows ?? 25_000;
  const maxColumns = options.maxColumns ?? 64;
  const source = input.replace(/^\uFEFF/, "");
  const matrix: string[][] = [];
  const matrixRowNumbers: number[] = [];
  let row: string[] = [];
  let field = "";
  let state: "start" | "unquoted" | "quoted" | "afterQuote" = "start";
  let i = 0;
  let line = 1, rowStartLine = 1;
  const commitRow = () => {
    row.push(field);
    field = "";
    state = "start";
    if (row.some((value) => value.trim() !== "")) {
      if (matrix.length >= maxRows + 1) throw new Error(`CSV exceeds the ${maxRows.toLocaleString()} row safety limit.`);
      if (row.length > maxColumns) throw new Error(`CSV exceeds the ${maxColumns} column safety limit.`);
      matrix.push(row);
      matrixRowNumbers.push(rowStartLine);
    }
    row = [];
  };
  while (i < source.length) {
    const char = source[i];
    if (state === "quoted") {
      if (char === '"' && source[i + 1] === '"') { field += '"'; i += 2; continue; }
      if (char === '"') { state = "afterQuote"; i += 1; continue; }
      if (char === "\r" || char === "\n") {
        if (char === "\r" && source[i + 1] === "\n") { field += "\r\n"; i += 2; }
        else { field += char; i += 1; }
        line += 1; continue;
      }
      field += char; i += 1; continue;
    }
    if (char === ",") { row.push(field); field = ""; state = "start"; i += 1; continue; }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      commitRow(); line += 1; rowStartLine = line; i += 1; continue;
    }
    if (state === "afterQuote") throw new Error(`CSV contains unexpected data after a closing quote on line ${line}.`);
    if (char === '"') {
      if (state === "start") { state = "quoted"; i += 1; continue; }
      throw new Error(`CSV contains an unescaped quote in an unquoted field on line ${line}.`);
    }
    field += char; state = "unquoted"; i += 1;
  }
  if (state === "quoted") throw new Error("CSV contains an unclosed quoted field.");
  if (field.length || row.length) commitRow();
  if (matrix.length < 2) throw new Error("CSV must contain a header row and at least one data row.");
  const headers = matrix[0].map((header, index) => header.trim() || `Column ${index + 1}`);
  if (headers.length > maxColumns) throw new Error(`CSV exceeds the ${maxColumns} column safety limit.`);
  const normalized = new Set<string>();
  for (const header of headers) {
    const key = header.toLocaleLowerCase();
    if (normalized.has(key)) throw new Error(`CSV contains a duplicate column: ${header}`);
    normalized.add(key);
  }
  const rows = matrix.slice(1).map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
  return { headers, rows, rowNumbers: matrixRowNumbers.slice(1) };
}

function protectFormula(value: string) {
  return /^[=+\-@]/.test(value.trimStart()) ? `'${value}` : value;
}

export function escapeCsv(value: unknown) {
  const text = protectFormula(value === null || value === undefined ? "" : String(value));
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function serializeCsv(headers: string[], rows: Array<Record<string, unknown>>) {
  return [headers.map(escapeCsv).join(","), ...rows.map((row) => headers.map((header) => escapeCsv(row[header])).join(","))].join("\r\n") + "\r\n";
}

export function downloadText(filename: string, content: string, type = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

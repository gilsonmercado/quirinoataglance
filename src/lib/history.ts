import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

export type HistoryEntry = { kind: "event" | "culture"; date: string; title: string; text: string; source: string };

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const KINDS = ["event", "culture"];

export function loadHistory(dir: string): HistoryEntry[] {
  const text = readFileSync(join(dir, "history.csv"), "utf8");
  try {
    const rows: Record<string, string>[] = parse(text, { columns: true, skip_empty_lines: true, trim: true, bom: true });
    return rows.map((r) => ({
      kind: (r.kind ?? "") as HistoryEntry["kind"],
      date: r.date ?? "",
      title: r.title ?? "",
      text: r.text ?? "",
      source: r.source ?? "",
    }));
  } catch (e) {
    throw new Error(`history.csv: ${(e as Error).message}`);
  }
}

// For pages: a data folder without history.csv simply has no entries yet.
export function loadHistoryOrEmpty(dir: string): HistoryEntry[] {
  return existsSync(join(dir, "history.csv")) ? loadHistory(dir) : [];
}

function isRealDate(text: string): boolean {
  const m = ISO_RE.exec(text);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

// Error messages, empty when the file is fine. Culture dates are free text; event dates are YYYY-MM-DD.
export function checkHistory(entries: HistoryEntry[], sourceIds: string[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  entries.forEach((e, i) => {
    const where = `history.csv row ${i + 1}`;
    if (!e.kind.trim()) errors.push(`${where}: kind is empty`);
    else if (!KINDS.includes(e.kind)) errors.push(`${where}: kind "${e.kind}" must be event or culture`);
    for (const f of ["date", "title", "text", "source"] as const) {
      if (!e[f].trim()) errors.push(`${where}: ${f} is empty`);
    }
    if (e.source.trim() && !sourceIds.includes(e.source)) errors.push(`${where}: unknown source "${e.source}"`);
    if (e.kind === "event" && e.date.trim() && !isRealDate(e.date.trim())) {
      errors.push(`${where}: date "${e.date}" must be a real date written YYYY-MM-DD`);
    }
    const t = e.title.trim();
    if (t) {
      if (seen.has(t)) errors.push(`${where}: duplicate title "${t}"`);
      seen.add(t);
    }
  });
  return errors;
}

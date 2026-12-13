import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

export type Leader = { place: string; office: string; name: string; party: string; source: string; as_of: string };

const PROVINCE_ID = "quirino";
const PROVINCE_OFFICES = ["governor", "vice-governor", "representative"];
const TOWN_OFFICES = ["mayor", "vice-mayor"];
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function loadLeaders(dir: string): Leader[] {
  const text = readFileSync(join(dir, "officials.csv"), "utf8");
  try {
    const rows: Record<string, string>[] = parse(text, { columns: true, skip_empty_lines: true, trim: true, bom: true });
    return rows.map((r) => ({
      place: r.place ?? "",
      office: r.office ?? "",
      name: r.name ?? "",
      party: r.party ?? "",
      source: r.source ?? "",
      as_of: r.as_of ?? "",
    }));
  } catch (e) {
    throw new Error(`officials.csv: ${(e as Error).message}`);
  }
}

// For pages: a data folder without officials.csv simply has no leaders yet.
export function loadLeadersOrEmpty(dir: string): Leader[] {
  return existsSync(join(dir, "officials.csv")) ? loadLeaders(dir) : [];
}

export function leaderOf(leaders: Leader[], place: string, office: string): Leader | undefined {
  return leaders.find((l) => l.place === place && l.office === office);
}

export function isRealDate(text: string): boolean {
  const m = ISO_RE.exec(text);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

// Error messages, empty when the file is fine. The province is the place with id "quirino".
export function checkLeaders(leaders: Leader[], placeIds: Set<string>, townIds: string[], sourceIds: Set<string>): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  leaders.forEach((l, i) => {
    const where = `officials.csv row ${i + 1}`;
    if (!placeIds.has(l.place)) errors.push(`${where}: unknown place "${l.place}"`);
    if (!sourceIds.has(l.source)) errors.push(`${where}: unknown source "${l.source}"`);
    const allowed = l.place === PROVINCE_ID ? PROVINCE_OFFICES : townIds.includes(l.place) ? TOWN_OFFICES : [];
    if (placeIds.has(l.place) && !allowed.includes(l.office)) {
      errors.push(`${where}: office "${l.office}" is not allowed for "${l.place}"`);
    }
    if (!l.name.trim()) errors.push(`${where}: name is empty`);
    if (!l.as_of.trim()) errors.push(`${where}: as_of is empty`);
    else if (!isRealDate(l.as_of.trim())) errors.push(`${where}: as_of "${l.as_of}" must be a real date written YYYY-MM-DD`);
    const key = `${l.place}|${l.office}`;
    if (seen.has(key)) errors.push(`${where}: duplicate place and office "${l.place}", "${l.office}"`);
    seen.add(key);
  });
  const need = (place: string, offices: string[]) => {
    for (const o of offices) {
      if (!leaderOf(leaders, place, o)) errors.push(`officials.csv: "${place}" has no ${o}`);
    }
  };
  need(PROVINCE_ID, ["governor", "vice-governor"]);
  for (const t of townIds) need(t, TOWN_OFFICES);
  return errors;
}

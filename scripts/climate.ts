// Pure helpers for the NASA POWER climate import. No network, no files.
import type { Row } from "./openstat-parse";

export const SRC_CLIMATE = "nasa-power-climate";
export const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export type Climatology = {
  period: { from: number; to: number };
  rainPerDay: number[];
  tempC: number[];
  rainAnnualPerDay: number;
  tempAnnualC: number;
};

// NASA gives millimetres per day. Month total = per-day value x days in the month (February is 28).
export function monthlyMm(perDay: number, month: number): number {
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new Error(`Month ${month} is not 1 to 12`);
  return Math.round(perDay * DAYS[month - 1]);
}

function series(json: any, name: string): { months: number[]; annual: number } {
  const p = json?.properties?.parameter?.[name];
  if (!p || typeof p !== "object") throw new Error(`NASA response has no ${name} values`);
  const read = (key: string) => {
    const v = p[key];
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`NASA ${name} ${key} is missing or not a number`);
    if (v === -999) throw new Error(`NASA ${name} ${key} is the fill value -999 (no data)`);
    return v;
  };
  return { months: MONTHS.map(read), annual: read("ANN") };
}

export function parseClimatology(json: unknown): Climatology {
  const range = (json as any)?.header?.range;
  const m = typeof range === "string" ? range.match(/([A-Za-z]+ )?(\d{4})\s*-\s*([A-Za-z]+ )?(\d{4})/) : null;
  if (!m) throw new Error("Cannot read the climatology period from the NASA response");
  const from = Number(m[2]);
  const to = Number(m[4]);
  if (!(from <= to)) throw new Error(`NASA period ${from}-${to} is not valid`);
  const rain = series(json, "PRECTOTCORR");
  const temp = series(json, "T2M");
  return { period: { from, to }, rainPerDay: rain.months, tempC: temp.months, rainAnnualPerDay: rain.annual, tempAnnualC: temp.annual };
}

const mm2 = (n: number) => String(n).padStart(2, "0");
export const rainIndicatorId = (month: number) => `rainfall_m${mm2(month)}_mm`;
export const tempIndicatorId = (month: number) => `temperature_m${mm2(month)}_c`;

export function climateRows(p: Climatology, placeId: string, sourceId: string, licence: string): Row[] {
  const year = String(p.period.to);
  const row = (indicator: string, value: number): Row => ({ place: placeId, indicator, year, value: String(value), source: sourceId, licence });
  const rain = p.rainPerDay.map((v, i) => monthlyMm(v, i + 1));
  return [
    ...rain.map((v, i) => row(rainIndicatorId(i + 1), v)),
    ...p.tempC.map((v, i) => row(tempIndicatorId(i + 1), v)),
    row("rainfall_annual_mm", rain.reduce((a, b) => a + b, 0)),
    row("temperature_mean_c", Number(p.tempAnnualC.toFixed(1))),
  ];
}

// The twelve months added up must match NASA's own annual figure (per day x 365) within 1%.
export function checkAnnualAgrees(p: Climatology): void {
  const sum = p.rainPerDay.reduce((a, v, i) => a + v * DAYS[i], 0);
  const annual = p.rainAnnualPerDay * 365;
  if (Math.abs(sum - annual) > annual * 0.01) {
    throw new Error(`Monthly rainfall adds up to ${sum.toFixed(0)} mm but NASA's annual figure gives ${annual.toFixed(0)} mm`);
  }
}

// Shared by the Economy tab and the Government page, so both pages use the same words and the same figures.
import { latest, type Dataset } from "./data";

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const billions = (n: number) => `${(n / 1e9).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} billion`;
// A figure from scene.ph is marked as not checked by this site; the decision comes from the source id.
export const notChecked = (source: string) => source.startsWith("scene-");
export const classWhen = (source: string, year: number) => (source === "psa-psgc-4q-2023" ? "as of the 4th quarter of 2023" : `as of ${year}`);
export const LGU_LABELS = {
  income: "Income of the provincial government",
  spending: "Spending of the provincial government",
  incomeClass: "Income class",
} as const;
export const lguFigures = (data: Dataset, province: string) => ({
  income: latest(data, province, "lgu_income_php"),
  spending: latest(data, province, "lgu_expenditure_php"),
  incomeClass: latest(data, province, "income_class"),
});

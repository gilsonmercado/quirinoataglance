export const PENDING = "Data pending";

export type SortDir = "asc" | "desc";

// Numeric text such as "1,200", "10.5%" or "300 persons"; null when there is no number.
export function parseNumeric(text: string): number | null {
  const m = text.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

// Returns the original indexes in sorted order. Pending/unparseable cells are always last.
export function sortRows(cells: string[], numeric: boolean, dir: SortDir): number[] {
  const sign = dir === "asc" ? 1 : -1;
  const keyed = cells.map((text, index) => {
    const t = text.trim();
    const pending = t === PENDING || t === "";
    const num = numeric && !pending ? parseNumeric(t) : null;
    return { index, t, pending: pending || (numeric && num === null), num };
  });
  keyed.sort((a, b) => {
    if (a.pending !== b.pending) return a.pending ? 1 : -1;
    if (a.pending) return a.index - b.index;
    const c = numeric
      ? (a.num as number) - (b.num as number)
      : a.t.localeCompare(b.t, "en", { sensitivity: "base", numeric: true });
    return c !== 0 ? c * sign : a.index - b.index;
  });
  return keyed.map((k) => k.index);
}

export function initSortableTables(root: ParentNode = document): void {
  root.querySelectorAll<HTMLTableElement>("table[data-sortable]").forEach((table) => {
    const tbody = table.tBodies[0];
    if (!tbody) return;
    table.querySelectorAll<HTMLButtonElement>("th button[data-col]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const th = btn.closest("th") as HTMLTableCellElement;
        const col = Number(btn.dataset.col);
        const dir: SortDir = th.getAttribute("aria-sort") === "ascending" ? "desc" : "asc";
        table.querySelectorAll("th[aria-sort]").forEach((h) => h.setAttribute("aria-sort", "none"));
        th.setAttribute("aria-sort", dir === "asc" ? "ascending" : "descending");
        const rows = Array.from(tbody.rows);
        const order = sortRows(
          rows.map((r) => r.cells[col]?.textContent ?? ""),
          btn.dataset.numeric === "true",
          dir,
        );
        order.forEach((i) => tbody.appendChild(rows[i]));
      });
    });
  });
}

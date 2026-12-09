export const PENDING = "Data pending";

export type SortDir = "asc" | "desc";

// Numeric text such as "1,200", "10.5%" or "300 persons"; null when there is no number.
export function parseNumeric(text: string): number | null {
  const m = text.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

// Returns the original indexes in sorted order. Pending/unparseable cells are always last.
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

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
      : collator.compare(a.t, b.t);
    return c !== 0 ? c * sign : a.index - b.index;
  });
  return keyed.map((k) => k.index);
}

// Moving every row to the end in sorted order keeps identity (focus, state). moveBefore is not in Safari yet.
function reorder(tbody: HTMLTableSectionElement, rows: HTMLTableRowElement[]): void {
  const mover = tbody as HTMLTableSectionElement & { moveBefore?: (node: Node, ref: Node | null) => void };
  for (const row of rows) {
    if (typeof mover.moveBefore === "function") mover.moveBefore(row, null);
    else tbody.appendChild(row);
  }
}

function sortBy(table: HTMLTableElement, button: HTMLButtonElement): void {
  const tbody = table.tBodies[0];
  const th = button.closest("th") as HTMLTableCellElement | null;
  if (!tbody || !th) return;
  const dir: SortDir = th.getAttribute("aria-sort") === "ascending" ? "desc" : "asc";
  for (const header of Array.from(table.tHead?.rows[0]?.cells ?? [])) header.removeAttribute("aria-sort");
  th.setAttribute("aria-sort", dir === "asc" ? "ascending" : "descending");
  const rows = Array.from(tbody.rows);
  const order = sortRows(
    rows.map((r) => r.cells[th.cellIndex]?.textContent ?? ""),
    th.dataset.type === "number",
    dir,
  );
  reorder(tbody, order.map((i) => rows[i]));
  // One message per sort, in a role=status element that already exists next to the table.
  const live = table.closest(".table-block")?.querySelector("[role=status]");
  if (live) live.textContent = `Sorted by ${button.textContent?.trim()}, ${dir === "asc" ? "ascending" : "descending"}, ${rows.length} rows`;
}

export function initSortableTables(root: ParentNode = document): void {
  root.querySelectorAll<HTMLTableElement>("table[data-sortable]").forEach((table) => {
    table.addEventListener("command", (event) => {
      const e = event as Event & { command?: string; source?: Element | null };
      if (e.command === "--sort" && e.source instanceof HTMLButtonElement) sortBy(table, e.source);
    });
    // Without invoker commands the command event never fires; in supporting browsers a click also
    // fires it, so this click listener is attached only when they are missing.
    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      table.querySelectorAll<HTMLButtonElement>('thead button[command="--sort"]').forEach((button) => {
        button.addEventListener("click", () => sortBy(table, button));
      });
    }
  });
}

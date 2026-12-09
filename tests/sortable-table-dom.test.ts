// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { initSortableTables } from "../src/scripts/sortable-table";

function setup() {
  document.body.innerHTML = `
    <table data-sortable>
      <thead><tr>
        <th scope="col" aria-sort="none"><button data-col="0" data-numeric="false">Name</button></th>
        <th scope="col" aria-sort="none"><button data-col="1" data-numeric="true">Pop</button></th>
      </tr></thead>
      <tbody>
        <tr><th scope="row">b</th><td>58,254</td></tr>
        <tr><th scope="row">c</th><td>Data pending</td></tr>
        <tr><th scope="row">a</th><td>9,000</td></tr>
        <tr><th scope="row">d</th><td>120,000</td></tr>
      </tbody>
    </table>`;
  initSortableTables();
  const th = document.querySelectorAll("th[scope=col]");
  const btn = document.querySelectorAll<HTMLButtonElement>("button");
  const names = () => Array.from(document.querySelectorAll("tbody tr")).map((r) => (r as HTMLTableRowElement).cells[0].textContent);
  return { th, btn, names };
}

describe("initSortableTables", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });
  it("sorts numeric column asc then desc with pending last and updates aria-sort", () => {
    const { th, btn, names } = setup();
    btn[1].click();
    expect(names()).toEqual(["a", "b", "d", "c"]);
    expect(th[1].getAttribute("aria-sort")).toBe("ascending");
    expect(th[0].getAttribute("aria-sort")).toBe("none");
    btn[1].click();
    expect(names()).toEqual(["d", "b", "a", "c"]);
    expect(th[1].getAttribute("aria-sort")).toBe("descending");
  });
  it("resets other columns when sorting a different column", () => {
    const { th, btn, names } = setup();
    btn[1].click();
    btn[0].click();
    expect(names()).toEqual(["a", "b", "c", "d"]);
    expect(th[0].getAttribute("aria-sort")).toBe("ascending");
    expect(th[1].getAttribute("aria-sort")).toBe("none");
  });
});

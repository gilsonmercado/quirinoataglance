// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { initSortableTables } from "../src/scripts/sortable-table";

function setup() {
  document.body.innerHTML = `
    <div class="table-block">
    <table id="t" data-sortable>
      <thead><tr>
        <th scope="col" data-type="text"><button type="button" commandfor="t" command="--sort">Name</button></th>
        <th scope="col" data-type="number"><button type="button" commandfor="t" command="--sort">Pop</button></th>
      </tr></thead>
      <tbody>
        <tr><th scope="row">b</th><td>58,254</td></tr>
        <tr><th scope="row">c</th><td>Data pending</td></tr>
        <tr><th scope="row">a</th><td>9,000</td></tr>
        <tr><th scope="row">d</th><td>120,000</td></tr>
      </tbody>
    </table>
    <p role="status"></p></div>`;
  initSortableTables();
  const th = document.querySelectorAll("th[scope=col]");
  const btn = document.querySelectorAll<HTMLButtonElement>("button");
  const names = () => Array.from(document.querySelectorAll("tbody tr")).map((r) => (r as HTMLTableRowElement).cells[0].textContent);
  const status = () => document.querySelector("[role=status]")!.textContent;
  return { th, btn, names, status };
}

describe("initSortableTables", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });
  it("sorts numeric column asc then desc with pending last; aria-sort only on the sorted th", () => {
    const { th, btn, names, status } = setup();
    btn[1].click();
    expect(names()).toEqual(["a", "b", "d", "c"]);
    expect(th[1].getAttribute("aria-sort")).toBe("ascending");
    expect(th[0].hasAttribute("aria-sort")).toBe(false);
    expect(status()).toBe("Sorted by Pop, ascending, 4 rows");
    btn[1].click();
    expect(names()).toEqual(["d", "b", "a", "c"]);
    expect(th[1].getAttribute("aria-sort")).toBe("descending");
  });
  it("removes aria-sort from other columns and starts ascending", () => {
    const { th, btn, names } = setup();
    btn[1].click();
    btn[0].click();
    expect(names()).toEqual(["a", "b", "c", "d"]);
    expect(th[0].getAttribute("aria-sort")).toBe("ascending");
    expect(th[1].hasAttribute("aria-sort")).toBe(false);
  });
  it("sorts once on a --sort command event", () => {
    const { th, names } = setup();
    const table = document.getElementById("t")!;
    const ev = Object.assign(new Event("command"), { command: "--sort", source: th[1].querySelector("button") });
    table.dispatchEvent(ev);
    expect(names()).toEqual(["a", "b", "d", "c"]);
  });
});

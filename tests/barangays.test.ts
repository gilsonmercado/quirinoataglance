import { describe, expect, it } from "vitest";
import { barangayHref, barangaySlug, barangaysOf, shareOfTown, slugify } from "../src/lib/barangays";
import { loadData, validate, type Dataset } from "../src/lib/data";

const ds = loadData("tests/fixtures/barangays");
const place = (id: string) => ds.places.find((p) => p.id === id)!;

describe("slugify", () => {
  it("lowercases, drops accents and joins words with single hyphens", () => {
    expect(slugify("Santo Niño")).toBe("santo-nino");
    expect(slugify("San Antonio (Poblacion)")).toBe("san-antonio-poblacion");
    expect(slugify("Dist. II")).toBe("dist-ii");
    expect(slugify("PEÑAFRANCIA")).toBe("penafrancia");
    expect(slugify(" (José)  Rizál ")).toBe("jose-rizal");
  });
});

describe("barangays", () => {
  it("the fixture is valid data", () => {
    expect(validate("tests/fixtures/barangays")).toEqual([]);
  });

  it("lists a town's barangays sorted by name, numbers in number order", () => {
    expect(barangaysOf(ds, "aglipay").map((p) => p.name)).toEqual(["San Antonio", "Villa 2", "Villa 10"]);
    expect(barangaysOf(ds, "saguday")).toEqual([]);
  });

  it("keeps the same name in two towns apart", () => {
    expect(barangaysOf(ds, "aglipay").map(barangayHref)).toContain("/towns/aglipay/san-antonio");
    expect(barangaysOf(ds, "diffun").map(barangayHref)).toContain("/towns/diffun/san-antonio");
    expect(barangaysOf(ds, "diffun").map((p) => p.id)).toEqual(["diffun-san-antonio"]);
  });

  it("takes the slug from the id without the town prefix", () => {
    expect(barangaySlug(place("aglipay-villa-10"))).toBe("villa-10");
  });
});

describe("shareOfTown", () => {
  const brgy = place("aglipay-san-antonio");

  it("is the barangay population as a percentage of the town's in the same year", () => {
    expect(shareOfTown(ds, brgy)).toEqual({ percent: 25, year: 2024 });
  });

  it("is null when the barangay has no population", () => {
    expect(shareOfTown(ds, place("aglipay-villa-2"))).toBeNull();
  });

  it("is null when the town has no population", () => {
    expect(shareOfTown(ds, place("diffun-san-antonio"))).toBeNull();
  });

  it("is null when the latest years differ", () => {
    const older: Dataset = {
      ...ds,
      observations: ds.observations.filter((o) => !(o.place === "aglipay" && o.year === 2024)),
    };
    expect(shareOfTown(older, brgy)).toBeNull();
  });
});

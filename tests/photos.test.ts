import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { checkImages, imageById, type ImageCredit } from "../src/lib/images";
import Photo from "../src/components/Photo.astro";

const good: ImageCredit = {
  id: "town-x",
  file: "quirino-province-museum.jpg",
  title: "A river",
  author: "A. Author",
  licence: "CC BY-SA 4.0",
  licence_url: "https://creativecommons.org/licenses/by-sa/4.0",
  source_url: "https://commons.wikimedia.org/wiki/File:A.jpg",
  alt: "A river between green hills",
};
const files = ["quirino-province-museum.jpg"];

describe("checkImages", () => {
  it("accepts a valid list, and a hero row with an empty alt", () => {
    expect(checkImages([good], files)).toEqual([]);
    expect(checkImages([{ ...good, id: "hero", alt: "" }], files)).toEqual([]);
    expect(checkImages([], files)).toEqual([]);
  });
  it("reports a missing file", () => {
    expect(checkImages([{ ...good, file: "nope.jpg" }], files).join()).toMatch(/row 1.*nope\.jpg.*not found/);
  });
  it("reports a non-free or empty licence", () => {
    expect(checkImages([{ ...good, licence: "CC BY-NC 4.0" }], files).join()).toMatch(/not free/);
    expect(checkImages([{ ...good, licence: "" }], files).join()).toMatch(/licence is empty/);
  });
  it("reports an empty author", () => {
    expect(checkImages([{ ...good, author: " " }], files).join()).toMatch(/author is empty/);
  });
  it("reports an empty alt for any id but hero", () => {
    expect(checkImages([{ ...good, alt: "" }], files).join()).toMatch(/alt is empty/);
  });
  it("reports a duplicate id", () => {
    expect(checkImages([good, good], files).join()).toMatch(/row 2.*duplicate id "town-x"/);
  });
  it("imageById finds a row or returns undefined", () => {
    expect(imageById([good], "town-x")).toBe(good);
    expect(imageById([good], "other")).toBeUndefined();
  });
});

describe("Photo", () => {
  const render = async (props: Record<string, unknown>) =>
    (await AstroContainer.create()).renderToString(Photo, { props });
  it("renders width, height, alt, lazy loading and the credit", async () => {
    const html = await render({ image: good, sizes: "(min-width: 56rem) 40rem, 100vw" });
    expect(html).toMatch(/<img[^>]*\swidth="1600"/);
    expect(html).toMatch(/<img[^>]*\sheight="\d+"/);
    expect(html).toMatch(/<img[^>]*\salt="A river between green hills"/);
    expect(html).toMatch(/<img[^>]*\sloading="lazy"/);
    expect(html).toContain("avif");
    expect(html).toContain("sizes=");
    expect(html).toContain("Photo: A river by A. Author");
    expect(html).toContain("CC BY-SA 4.0");
  });
  it("can load eagerly and takes a class", async () => {
    const html = await render({ image: good, sizes: "100vw", loading: "eager", class: "wide" });
    expect(html).toMatch(/<img[^>]*\sloading="eager"/);
    expect(html).toMatch(/<figure[^>]*class="[^"]*wide/);
  });
  it("renders nothing when the file is missing", async () => {
    const html = await render({ image: { ...good, file: "nope.jpg" }, sizes: "100vw" });
    expect(html).not.toContain("<img");
  });
});

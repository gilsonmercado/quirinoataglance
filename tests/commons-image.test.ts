import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isFreeLicence } from "../src/lib/images";
import { appendImageRow, parseImageInfo, stripHtml, toImageRow, type CommonsMeta } from "../scripts/fetch-commons-image";

const api = {
  query: {
    pages: {
      "123": {
        title: "File:Quirino Capitol.jpg",
        imageinfo: [
          {
            thumburl: "https://upload.wikimedia.org/thumb/x/2400px-Quirino_Capitol.jpg",
            thumbwidth: 2400,
            width: 4000,
            height: 3000,
            descriptionurl: "https://commons.wikimedia.org/wiki/File:Quirino_Capitol.jpg",
            extmetadata: {
              Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:Jo" title="User:Jo">Jo &amp; Co</a>' },
              LicenseShortName: { value: "CC BY-SA 4.0" },
              LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0" },
              ObjectName: { value: "Quirino Capitol" },
            },
          },
        ],
      },
    },
  },
};

describe("stripHtml", () => {
  it("removes tags and decodes entities", () => {
    expect(stripHtml('<a href="x">Jo &amp; Co</a>\n <b>Ltd</b>')).toBe("Jo & Co Ltd");
  });
});

describe("parseImageInfo", () => {
  it("reads the Commons response into plain metadata", () => {
    const m = parseImageInfo(api);
    expect(m.author).toBe("Jo & Co");
    expect(m.licence).toBe("CC BY-SA 4.0");
    expect(m.licenceUrl).toBe("https://creativecommons.org/licenses/by-sa/4.0");
    expect(m.sourceUrl).toBe("https://commons.wikimedia.org/wiki/File:Quirino_Capitol.jpg");
    expect(m.url).toContain("2400px");
    expect(m.title).toBe("Quirino Capitol");
  });
  it("builds a real thumbnail URL when Commons returns the unscaled original", () => {
    const info = { ...api.query.pages["123"].imageinfo[0], thumburl: "https://upload.wikimedia.org/wikipedia/commons/9/9e/Q.jpg?x=1", url: "https://upload.wikimedia.org/wikipedia/commons/9/9e/Q.jpg" };
    const m = parseImageInfo({ query: { pages: { "1": { title: "File:Q.jpg", imageinfo: [info] } } } });
    expect(m.url).toBe("https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Q.jpg/2400px-Q.jpg");
  });
  it("throws when the file is missing", () => {
    expect(() => parseImageInfo({ query: { pages: { "-1": { missing: "" } } } })).toThrow(/not found/i);
  });
});

describe("toImageRow", () => {
  const meta: CommonsMeta = {
    url: "u", title: "T", author: "Jo", licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0", sourceUrl: "https://commons.wikimedia.org/wiki/File:T.jpg",
  };
  it("builds a csv row in header order and keeps the licence URL", () => {
    const row = toImageRow(meta, "hero", "hero.jpg", "A view");
    expect(row).toBe('hero,hero.jpg,T,Jo,CC BY 4.0,https://creativecommons.org/licenses/by/4.0,https://commons.wikimedia.org/wiki/File:T.jpg,A view');
  });
  it("quotes fields that contain commas or quotes", () => {
    const row = toImageRow({ ...meta, title: 'A, "B"' }, "hero", "hero.jpg", "");
    expect(row).toContain('"A, ""B"""');
    expect(row.endsWith(",")).toBe(true);
  });
  it("uses the same free-licence rule as the validator", () => {
    expect(isFreeLicence(meta.licence)).toBe(true);
  });
});

describe("appendImageRow", () => {
  const header = "id,file,title,author,licence,licence_url,source_url,alt";
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "images-csv-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  it("creates a missing file with its header, then the row", () => {
    const csv = join(dir, "data", "images.csv");
    appendImageRow(csv, "a,b");
    expect(readFileSync(csv, "utf8")).toBe(`${header}\na,b\n`);
  });
  it("appends to an existing file without repeating the header", () => {
    const csv = join(dir, "images.csv");
    writeFileSync(csv, `${header}\nold,row\n`);
    appendImageRow(csv, "a,b");
    expect(readFileSync(csv, "utf8")).toBe(`${header}\nold,row\na,b\n`);
  });
  it("uses the file's own CRLF line ending", () => {
    const csv = join(dir, "images.csv");
    writeFileSync(csv, `${header}\r\nold,row\r\n`);
    appendImageRow(csv, "a,b");
    expect(readFileSync(csv, "utf8")).toBe(`${header}\r\nold,row\r\na,b\r\n`);
  });
  it("adds a line break first when the last line has none", () => {
    const csv = join(dir, "images.csv");
    writeFileSync(csv, `${header}\r\nold,row`);
    appendImageRow(csv, "a,b");
    expect(readFileSync(csv, "utf8")).toBe(`${header}\r\nold,row\r\na,b\r\n`);
    writeFileSync(csv, header);
    appendImageRow(csv, "a,b");
    expect(readFileSync(csv, "utf8")).toBe(`${header}\na,b\n`);
  });
});

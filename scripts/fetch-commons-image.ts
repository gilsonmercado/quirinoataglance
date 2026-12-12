// Run once by the maintainer to add a hero photo; not part of the build.
//   npx tsx scripts/fetch-commons-image.ts "File:Some name.jpg" <id> <saved-name.jpg> ["alt text"]
// Downloads a 1920 px wide copy (Commons only serves standard thumbnail widths; 2400 is refused) into src/assets/photos/ and appends the credit row to data/images.csv.
//   npx tsx scripts/fetch-commons-image.ts --category "Category:Quirino Provincial Capitol"
// lists the files in a Commons category.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { isFreeLicence } from "../src/lib/images";

const API = "https://commons.wikimedia.org/w/api.php";
const USER_AGENT = "QuirinoAtAGlance/0.1 (https://github.com/gilsonmercado/quirinoataglance)";
const PHOTOS_DIR = "src/assets/photos";
const IMAGES_CSV = "data/images.csv";

export type CommonsMeta = {
  url: string;
  title: string;
  author: string;
  licence: string;
  licenceUrl: string;
  sourceUrl: string;
};

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

// Commons sometimes returns the full original as the "thumbnail". Build the real thumb URL when the original is wider.
function scaledUrl(info: any): string {
  const url = String(info.thumburl ?? info.url);
  const want = Number(info.thumbwidth ?? 0);
  const orig = String(info.url ?? "").split("?")[0];
  const m = orig.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(.+)\/([^/]+)$/);
  if (url.includes("/thumb/") || !want || !m || Number(info.width) <= want) return url;
  return `${m[1]}/thumb/${m[2]}/${m[3]}/${want}px-${m[3]}`;
}

// Reads the Commons imageinfo response (iiprop=url|extmetadata with iiurlwidth) into plain metadata.
export function parseImageInfo(json: any): CommonsMeta {
  const pages = json?.query?.pages ?? {};
  const page: any = Object.values(pages)[0];
  const info = page?.imageinfo?.[0];
  if (!page || !info) throw new Error("File not found on Commons");
  const ext = info.extmetadata ?? {};
  const val = (k: string) => stripHtml(String(ext[k]?.value ?? ""));
  const licenceUrl = val("LicenseUrl");
  return {
    url: scaledUrl(info),
    title: val("ObjectName") || String(page.title ?? "").replace(/^File:/, "").replace(/\.[A-Za-z]+$/, ""),
    author: val("Artist"),
    licence: val("LicenseShortName"),
    licenceUrl,
    sourceUrl: String(info.descriptionurl ?? ""),
  };
}

const csvField = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

// One images.csv row, in header order: id,file,title,author,licence,licence_url,source_url,alt
export function toImageRow(meta: CommonsMeta, id: string, file: string, alt: string): string {
  return [id, file, meta.title, meta.author, meta.licence, meta.licenceUrl, meta.sourceUrl, alt].map(csvField).join(",");
}

// Appends a row to images.csv, creating the file with its header first if it is not there.
export function appendImageRow(csvPath: string, row: string): void {
  if (!existsSync(csvPath)) {
    mkdirSync(dirname(csvPath), { recursive: true });
    writeFileSync(csvPath, "id,file,title,author,licence,licence_url,source_url,alt\n");
  }
  const text = readFileSync(csvPath, "utf8");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  appendFileSync(csvPath, (text === "" || /\r?\n$/.test(text) ? "" : eol) + row + eol);
}

async function getJson(params: Record<string, string>): Promise<any> {
  const res = await fetch(`${API}?${new URLSearchParams({ format: "json", ...params })}`, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`Commons API ${res.status}`);
  return res.json();
}

export async function fetchCommonsImage(fileTitle: string, width = 1920): Promise<CommonsMeta> {
  const title = fileTitle.startsWith("File:") ? fileTitle : `File:${fileTitle}`;
  return parseImageInfo(
    await getJson({ action: "query", prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: String(width), titles: title }),
  );
}

async function main(args: string[]) {
  if (args[0] === "--category") {
    const j = await getJson({ action: "query", list: "categorymembers", cmtitle: args[1], cmtype: "file", cmlimit: "200" });
    for (const m of j.query.categorymembers) console.log(m.title);
    return;
  }
  const [fileTitle, id, file, alt = ""] = args;
  if (!fileTitle || !id || !file) throw new Error('Usage: fetch-commons-image.ts "File:Name.jpg" <id> <saved-name.jpg> ["alt"]');
  if (!/^[\w.-]+\.jpe?g$/i.test(file) || file.includes("..")) throw new Error("Saved name must be a plain .jpg file name");
  const meta = await fetchCommonsImage(fileTitle);
  if (!isFreeLicence(meta.licence)) throw new Error(`Licence "${meta.licence}" is not free; not downloading`);
  if (!meta.author) throw new Error("No author on Commons; fill it in by hand");
  const res = await fetch(meta.url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) throw new Error("Downloaded file is not a JPEG");
  mkdirSync(PHOTOS_DIR, { recursive: true });
  writeFileSync(join(PHOTOS_DIR, file), buf);
  appendImageRow(IMAGES_CSV, toImageRow(meta, id, file, alt));
  console.log(`Saved ${join(PHOTOS_DIR, file)} (${buf.length} bytes) and added a row to ${IMAGES_CSV}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}

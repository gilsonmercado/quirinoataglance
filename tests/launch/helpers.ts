import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { extname, join, resolve } from "node:path";
import type { AddressInfo } from "node:net";
import { barangayHref, barangaysOf } from "../../src/lib/barangays";
import { loadData } from "../../src/lib/data";

export const DIST = resolve("dist");

export function builtPages(dir: string = DIST): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) {
        // Pagefind writes its own index and UI files here; they are not site pages.
        if (d === dir && name === "pagefind") continue;
        walk(p);
      } else if (name.endsWith(".html")) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

// "/towns/aglipay/" for dist/towns/aglipay/index.html
export function urlOf(file: string, dir: string = DIST): string {
  const rel = file.slice(dir.length).replaceAll("\\", "/").replace(/index\.html$/, "");
  return rel.startsWith("/") ? rel : `/${rel}`;
}

export const isBarangayPage = (file: string) => /^\/towns\/[^/]+\/[^/]+\/$/.test(urlOf(file));

// The small pages Astro writes at old addresses (redirects in astro.config.mjs): they only forward to the new page.
export const isForwardPage = (file: string) => /<meta http-equiv="refresh"/i.test(readFileSync(file, "utf8"));

// The pages the browser checks visit. The barangay pages share one template, so opening all of them
// would add minutes and find nothing new: one per town, plus the longest name (the likeliest to overflow).
// Forwarding pages are left out: a browser opening one lands on the new page, which is checked itself.
export function launchPages(): string[] {
  const data = loadData("data");
  const barangays = data.places.filter((p) => p.type === "barangay");
  const longest = [...barangays].sort((a, b) => b.name.length - a.name.length)[0];
  const sample = new Set(
    data.places
      .filter((p) => p.type === "municipality")
      .map((town) => barangaysOf(data, town.id)[0])
      .concat(longest)
      .map((b) => `${barangayHref(b)}/`),
  );
  return builtPages().filter((file) => !isForwardPage(file) && (!isBarangayPage(file) || sample.has(urlOf(file))));
}

export const readHtml = (file: string) => readFileSync(file, "utf8");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".geojson": "application/json",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
  ".wasm": "application/wasm",
};

// Tiny static server over dist/, so root-relative links such as /glossary work in a browser.
export function serveDist(): Promise<{ server: Server; origin: string }> {
  const server = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? "/").split("?")[0].split("#")[0]);
    let file = join(DIST, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!file.startsWith(DIST) || !existsSync(file)) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  return new Promise((ok) =>
    server.listen(0, "127.0.0.1", () =>
      ok({ server, origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }),
    ),
  );
}

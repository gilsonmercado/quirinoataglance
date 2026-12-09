export interface PagefindResultData {
  url: string;
  meta?: { title?: string };
  excerpt?: string;
}

export interface ResultItem {
  url: string;
  title: string;
  excerpt: string;
}

// Pagefind excerpts carry <mark> tags and HTML entities; keep plain text only.
function plainText(html: string): string {
  // DOMParser documents are inert: no scripts run and no resources load.
  const parsed = new DOMParser().parseFromString(html, "text/html");
  return (parsed.body.textContent ?? "").trim();
}

export function toResultItem(data: PagefindResultData): ResultItem {
  return {
    url: data.url,
    title: data.meta?.title?.trim() || data.url,
    excerpt: plainText(data.excerpt ?? ""),
  };
}

export function renderResults(list: HTMLElement, items: ResultItem[]): void {
  list.replaceChildren();
  for (const item of items) {
    const li = document.createElement("li");
    const h3 = document.createElement("h3");
    const a = document.createElement("a");
    a.href = item.url;
    a.textContent = item.title;
    h3.append(a);
    li.append(h3);
    if (item.excerpt) {
      const p = document.createElement("p");
      p.textContent = item.excerpt;
      li.append(p);
    }
    list.append(li);
  }
}

export function countMessage(n: number): string {
  if (n === 0) return "No results";
  return n === 1 ? "1 result" : `${n} results`;
}

const PAGEFIND_URL = "/pagefind/pagefind.js";

export async function initSearch(): Promise<void> {
  const input = document.querySelector<HTMLInputElement>('input[type="search"][name="q"]');
  const list = document.getElementById("search-results");
  const status = document.getElementById("search-status");
  const fallback = document.getElementById("search-fallback");
  if (!input || !list || !status) return;

  const q = new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
  input.value = q;
  if (!q) return;

  try {
    const pagefind = await import(/* @vite-ignore */ PAGEFIND_URL);
    await pagefind.init();
    const search = await pagefind.search(q);
    const data: PagefindResultData[] = await Promise.all(search.results.map((r: { data: () => Promise<PagefindResultData> }) => r.data()));
    renderResults(list, data.map(toResultItem));
    status.textContent = countMessage(data.length);
    if (fallback) fallback.hidden = true;
  } catch {
    if (fallback) fallback.hidden = false;
    status.textContent = "";
  }
}

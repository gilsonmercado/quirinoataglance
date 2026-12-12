import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

export type Story = { id: string; title: string; text: string; image: string; source: string; source_url: string };

const FIELDS = ["id", "title", "text", "image", "source", "source_url"] as const;

export function loadStories(dir: string): Story[] {
  const text = readFileSync(join(dir, "stories.csv"), "utf8");
  try {
    const rows: Record<string, string>[] = parse(text, { columns: true, skip_empty_lines: true, trim: true, bom: true });
    return rows.map((r) => ({
      id: r.id ?? "",
      title: r.title ?? "",
      text: r.text ?? "",
      image: r.image ?? "",
      source: r.source ?? "",
      source_url: r.source_url ?? "",
    }));
  } catch (e) {
    throw new Error(`stories.csv: ${(e as Error).message}`);
  }
}

// For pages: a data folder without stories.csv simply has no stories yet.
export function loadStoriesOrEmpty(dir: string): Story[] {
  return existsSync(join(dir, "stories.csv")) ? loadStories(dir) : [];
}

// Error messages, empty when the file is fine.
export function checkStories(stories: Story[], imageIds: string[], sourceIds: string[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  stories.forEach((s, i) => {
    const where = `stories.csv row ${i + 1}`;
    for (const f of FIELDS) {
      if (!s[f].trim()) errors.push(`${where}: ${f} is empty`);
    }
    if (s.image.trim() && !imageIds.includes(s.image)) errors.push(`${where}: unknown image "${s.image}"`);
    if (s.source.trim() && !sourceIds.includes(s.source)) errors.push(`${where}: unknown source "${s.source}"`);
    const id = s.id.trim();
    if (id) {
      if (seen.has(id)) errors.push(`${where}: duplicate id "${id}"`);
      seen.add(id);
    }
  });
  return errors;
}

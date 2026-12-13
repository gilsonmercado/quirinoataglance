import type { Source } from "./data";

export function createRefs(sources: Source[]) {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const order: string[] = [];
  return {
    mark(ids: string[]): number[] {
      return ids.map((id) => {
        if (!byId.has(id)) throw new Error(`Unknown source id: ${id}`);
        let i = order.indexOf(id);
        if (i < 0) i = order.push(id) - 1;
        return i + 1;
      });
    },
    list(): { n: number; source: Source }[] {
      return order.map((id, i) => ({ n: i + 1, source: byId.get(id)! }));
    },
  };
}

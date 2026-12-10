import type { ExtractedTable } from "../shared/types";

// shortcut: tables with the same address, headers and nearest heading count as the same table (the newer copy
// wins); add the table's position to the key if a tool shows two different tables that match on all three.
const keyOf = (t: ExtractedTable) => JSON.stringify([t.pageUrl, t.headers, t.context?.at(-1)?.text ?? ""]);

// shortcut: past this many tables the oldest are dropped, to stay within the browser's session storage;
// move storage to IndexedDB if users need more.
export const MAX_TABLES = 500;

/** Adds the tables just read to those read before: a table seen again replaces its older copy, the rest are kept. */
export function mergeTables(previous: ExtractedTable[], fresh: ExtractedTable[]): ExtractedTable[] {
  const byKey = new Map(previous.map((t) => [keyOf(t), t]));
  for (const t of fresh) {
    byKey.delete(keyOf(t)); // re-insert so the newest are last and the oldest are dropped first
    byKey.set(keyOf(t), t);
  }
  return [...byKey.values()].slice(-MAX_TABLES);
}

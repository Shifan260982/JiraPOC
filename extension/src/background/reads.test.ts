import { describe, expect, it } from "vitest";
import type { ExtractedTable } from "../shared/types";
import { MAX_TABLES, mergeTables } from "./reads";

const table = (heading: string, rows: string[], headers = ["Key", "Status"]): ExtractedTable => ({
  pageUrl: "https://tool.example.com/", pageTitle: "Tool", tableIndex: 0, paginationStep: 0, headers,
  context: [{ text: heading, cls: "section-header" }], rows: rows.map((r) => [{ text: r }]),
});

describe("mergeTables", () => {
  it("keeps tables from earlier views and replaces a table seen again with its newer copy", () => {
    const home = table("Recently Created Stories", ["a"]);
    const delivery = table("MATPLAN", ["P18-9202"]);
    const merged = mergeTables(mergeTables([], [home]), [delivery, table("Recently Created Stories", ["a", "b"])]);
    expect(merged.map((t) => [t.context![0].text, t.rows.length])).toEqual([["MATPLAN", 1], ["Recently Created Stories", 2]]);
  });
  it("tells apart tables with the same heading but different columns", () => {
    expect(mergeTables([table("Tickets", ["x"])], [table("Tickets", ["y"], ["Epic"])])).toHaveLength(2);
  });
  it("drops the oldest tables past the limit", () => {
    const many = Array.from({ length: MAX_TABLES + 2 }, (_, i) => table(`T${i}`, ["r"]));
    const merged = mergeTables([], many);
    expect(merged).toHaveLength(MAX_TABLES);
    expect(merged[0].context![0].text).toBe("T2");
  });
});

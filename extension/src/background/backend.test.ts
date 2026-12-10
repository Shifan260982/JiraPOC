import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../shared/settings";
import { ingestTables } from "./backend";

describe("ingestTables", () => {
  it("sends spans, headings and cell parts the board parser needs, and updates the given dataset", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await ingestTables(DEFAULT_SETTINGS, [{
      pageUrl: "http://t/board.html", pageTitle: "B", tableIndex: 0, paginationStep: 0, headers: ["Delivery Point", "Nov '26"],
      headerSpans: [1, 2], context: [{ text: "Stock Sync", cls: "rpt-ws-hdr" }],
      rows: [[{ text: "Tester(s)" }, { text: "Zara D. 20%", span: 2, parts: [{ text: "Zara D. 20%", cls: "pchip over" }] }]],
    }], "2026-11-23T10:30:00Z", "ds-1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://jirapoc-production.up.railway.app/api/v1/sources/utility/ingest?dataset_id=ds-1");
    const body = JSON.parse(init.body);
    expect(body.pages_visited).toEqual(["http://t/board.html"]);
    expect(body.tables[0].header_spans).toEqual([1, 2]);
    expect(body.tables[0].context).toEqual([{ text: "Stock Sync", cls: "rpt-ws-hdr" }]);
    expect(body.tables[0].rows[0][1].parts[0].cls).toBe("pchip over");
    vi.unstubAllGlobals();
  });
});

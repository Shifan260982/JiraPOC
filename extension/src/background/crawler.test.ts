import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../shared/settings";
import { parentPages, runScan } from "./crawler";

describe("parentPages", () => {
  it("offers the open page, its folder and the home page once each", () => {
    expect(parentPages("http://localhost:5500/board.html")).toEqual(["http://localhost:5500/board.html", "http://localhost:5500/"]);
    expect(parentPages("https://tool.example.com/projects/p1/board?x=1")).toEqual([
      "https://tool.example.com/projects/p1/board?x=1", "https://tool.example.com/projects/p1", "https://tool.example.com/",
    ]);
    expect(parentPages("https://tool.example.com/")).toEqual(["https://tool.example.com/"]);
  });
  it("ignores pages that are not web pages", () => {
    expect(parentPages("chrome://extensions")).toEqual([]);
  });
});

describe("runScan", () => {
  it("reads the open tab as it is and loads the other pages in a background tab", async () => {
    const OPEN = 7, BG = 99;
    const urls: Record<number, string> = { [OPEN]: "https://tool.example.com/#/reports" };
    const listeners: ((id: number, info: { status?: string }) => void)[] = [];
    const update = vi.fn(async (id: number, { url }: { url: string }) => {
      urls[id] = url;
      queueMicrotask(() => listeners.forEach((l) => l(id, { status: "complete" })));
    });
    const executeScript = vi.fn(async () => [{ result: { title: "T", tables: [], links: [], timedOut: false } }]);
    vi.stubGlobal("chrome", {
      tabs: {
        create: async () => ({ id: BG }), remove: async () => undefined, update,
        get: async (id: number) => ({ url: urls[id] }),
        onUpdated: { addListener: (l: (typeof listeners)[0]) => listeners.push(l), removeListener: () => undefined },
      },
      scripting: { executeScript },
    });
    const settings = { ...DEFAULT_SETTINGS, startUrls: ["https://tool.example.com/#/reports", "https://tool.example.com/board"] };
    const result = await runScan(settings, () => undefined, () => false, { id: OPEN, url: urls[OPEN] });

    expect(result.pagesVisited).toHaveLength(2);
    expect(update.mock.calls.map(([id]) => id)).toEqual([BG]); // the user's tab is never navigated
    const calls = executeScript.mock.calls as unknown as [{ target: { tabId: number }; args: [{ maxPaginationClicks: number }] }][];
    expect(calls.map(([c]) => [c.target.tabId, c.args[0].maxPaginationClicks])).toEqual([[OPEN, 0], [BG, settings.maxPaginationClicks]]);
    vi.unstubAllGlobals();
  });
});

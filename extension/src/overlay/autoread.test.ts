import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PageResult } from "../shared/types";

const extractPage = vi.fn<() => Promise<PageResult>>();
vi.mock("../background/extract", () => ({ extractPage: () => extractPage() }));
const { AFTER_CHANGE_MS, startAutoRead } = await import("./autoread");

const page = (rows: string[]): PageResult => ({
  title: "Tool", links: [], timedOut: false,
  tables: [{ tableIndex: 0, paginationStep: 0, headers: ["Key"], rows: rows.map((r) => [{ text: r }]) }],
});
const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = "<p>start</p>";
});
afterEach(() => {
  vi.useRealTimers();
  extractPage.mockReset();
});

describe("startAutoRead", () => {
  it("reads at once, again after the page changes, and only passes on tables that changed", async () => {
    extractPage.mockResolvedValueOnce(page(["A"])).mockResolvedValueOnce(page(["A"])).mockResolvedValueOnce(page(["A", "B"]));
    const onRead = vi.fn(async () => undefined);
    startAutoRead(onRead, () => false);
    await flush();
    expect(onRead).toHaveBeenCalledTimes(1);

    document.body.append("tick"); // e.g. a clock updating: same tables, nothing sent
    await vi.advanceTimersByTimeAsync(AFTER_CHANGE_MS);
    expect(onRead).toHaveBeenCalledTimes(1);

    document.body.append("new view");
    await vi.advanceTimersByTimeAsync(AFTER_CHANGE_MS);
    expect(onRead).toHaveBeenCalledTimes(2);
    expect(onRead.mock.lastCall).toEqual([page(["A", "B"])]);
  });

  it("retries a version the server refused, and reads nothing while paused", async () => {
    let paused = false;
    extractPage.mockResolvedValue(page(["A"]));
    const onRead = vi.fn().mockRejectedValueOnce(new Error("server down")).mockResolvedValue(undefined);
    startAutoRead(onRead, () => paused);
    await flush();
    document.body.append("x");
    await vi.advanceTimersByTimeAsync(AFTER_CHANGE_MS);
    expect(onRead).toHaveBeenCalledTimes(2); // same tables, but the first attempt failed

    paused = true;
    extractPage.mockResolvedValue(page(["B"]));
    document.body.append("y");
    await vi.advanceTimersByTimeAsync(AFTER_CHANGE_MS);
    expect(onRead).toHaveBeenCalledTimes(2);
  });
});

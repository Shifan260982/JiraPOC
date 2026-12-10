import { extractPage, type ExtractOptions } from "../background/extract";
import type { PageResult } from "../shared/types";

// Never clicks anything: no "next page" button, so only what the user has on screen (and hidden tabs already
// loaded into the page) is read.
const OPTIONS: ExtractOptions = { nextPageSelector: "", maxPaginationClicks: 0, settleMs: 1_000, tableWaitMs: 0, timeoutMs: 8_000 };
/** How long after the page starts changing to read it again; also the most often a busy page is read. */
export const AFTER_CHANGE_MS = 2_500;

/**
 * Reads the page now and again whenever it changes (a new view, a filter, a table filling in), and passes on
 * each version whose tables differ from the last one passed on. onRead throws to have the same version retried
 * at the next change.
 */
export function startAutoRead(onRead: (page: PageResult) => Promise<void>, isPaused: () => boolean): { readNow: () => void } {
  let last: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let again = false;

  const run = async () => {
    timer = undefined;
    if (isPaused()) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      const page = await extractPage(OPTIONS);
      const signature = JSON.stringify(page.tables);
      if (signature !== last) {
        await onRead(page);
        last = signature;
      }
    } catch {
      // onRead reported the problem to the user; the next change retries.
    } finally {
      running = false;
      if (again) {
        again = false;
        schedule();
      }
    }
  };
  // Throttle, not debounce: a page that never stops changing (a clock, a spinner) is still read every few seconds.
  const schedule = () => {
    timer ??= setTimeout(() => void run(), AFTER_CHANGE_MS);
  };

  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
  void run();
  return {
    readNow: () => {
      last = null;
      void run();
    },
  };
}

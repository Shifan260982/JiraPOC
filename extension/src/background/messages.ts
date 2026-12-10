import {
  clearChatSession, loadChatSession, loadSites, saveChatSession,
  type ChatReply, type ChatStatus, type OverlayRequest, type ReadSummary, type Result,
} from "../shared/chat";
import { loadSettings } from "../shared/settings";
import type { Reads } from "../shared/types";
import { normaliseUrl } from "../shared/urls";
import { ingestTables } from "./backend";
import { mergeTables } from "./reads";

const READS = "reads";

const loadReads = async () => ((await chrome.storage.session.get(READS))[READS] as Reads | undefined) ?? null;

async function callBackend<T>(path: string, init?: RequestInit): Promise<Result<T>> {
  const session = await loadChatSession();
  if (!session) return { ok: false, error: "No data yet. Open a page of the tool that shows tables and I'll read it." };
  const url = new URL(path, session.backendUrl);
  if (!init) url.searchParams.set("dataset_id", session.datasetId);
  try {
    const res = await fetch(url, init && {
      ...init,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...JSON.parse(String(init.body)), dataset_id: session.datasetId }),
    });
    if (res.status === 404) return { ok: false, error: "The server no longer has this data. Clear the data and I'll read this page again." };
    if (!res.ok) return { ok: false, error: `The assistant server returned an error (${res.status}).` };
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, error: "Can't reach the assistant server. Check it is running." };
  }
}

// Reads arrive whenever a page changes; one at a time, so two views never overwrite each other's merge.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

async function readView(msg: Extract<OverlayRequest, { type: "read:view" }>, sites: string[]): Promise<Result<ReadSummary>> {
  const settings = await loadSettings();
  const pageUrl = normaliseUrl(msg.url) ?? msg.url;
  const tables = mergeTables((await loadReads())?.tables ?? [], msg.tables.map((t) => ({ ...t, pageUrl, pageTitle: msg.title })));
  const readAt = new Date().toISOString();
  const session = await loadChatSession();
  try {
    const res = await ingestTables(settings, tables, readAt, session?.backendUrl === settings.backendUrl ? session.datasetId : undefined);
    await chrome.storage.session.set({ [READS]: { tables, readAt } satisfies Reads });
    await saveChatSession({ datasetId: res.dataset_id, backendUrl: settings.backendUrl, toolOrigins: sites, readAt });
    return { ok: true, data: { tables: tables.length, readAt } };
  } catch (e) {
    return { ok: false, error: `The assistant server didn't accept the data. ${e instanceof Error ? e.message : String(e)}` };
  }
}

/** Requests from the bot in the tool's pages; only pages of a site the user turned reading on for are answered. */
export async function handleMessage(msg: OverlayRequest, pageUrl: string): Promise<Result<unknown>> {
  const sites = await loadSites();
  if (!sites.includes(new URL(pageUrl).origin)) {
    return { ok: false, error: "Reading isn't turned on for this site. Click the extension's icon to turn it on." };
  }
  switch (msg.type) {
    case "chat:status": {
      const session = await loadChatSession();
      const res = await callBackend<ChatStatus>("/api/v1/chat/status");
      return res.ok && session ? { ok: true, data: { ...res.data, read_at: session.readAt } } : res;
    }
    case "chat:ask":
      return callBackend<ChatReply>("/api/v1/chat", {
        method: "POST", body: JSON.stringify({ message: msg.message, history: msg.history.slice(-20) }),
      });
    case "read:view":
      return serial(() => readView(msg, sites));
    case "read:summary": {
      const reads = await loadReads();
      return { ok: true, data: reads ? ({ tables: reads.tables.length, readAt: reads.readAt } satisfies ReadSummary) : null };
    }
    case "read:clear":
      return serial(async () => {
        await chrome.storage.session.remove(READS);
        await clearChatSession();
        return { ok: true, data: null };
      });
    case "read:export":
      return { ok: true, data: await loadReads() };
    default:
      return { ok: false, error: "Unknown request" };
  }
}

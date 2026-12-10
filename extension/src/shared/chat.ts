/** Contract between the floating chat (content script), the service worker and the backend chat API. */
import type { PageResult } from "./types";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface Evidence {
  label: string;
  url?: string | null;
}

export interface ChatReply {
  text: string;
  mode: "demo" | "llm";
  evidence: Evidence[];
  tools_used: string[];
}

export interface ChatStatus {
  mode: "demo" | "llm";
  model?: string | null;
  as_of: string | null;
  /** Added by the extension: ISO time the tool was read. */
  read_at?: string;
  projects: string[];
  workstreams: number;
  suggestions: string[];
}

export type OverlayRequest =
  | { type: "chat:status" }
  | { type: "chat:ask"; message: string; history: ChatTurn[] }
  /** The tables now on the page; the service worker adds them to what was read before and sends it all on. */
  | { type: "read:view"; url: string; title: string; tables: PageResult["tables"] }
  | { type: "read:summary" }
  | { type: "read:clear" }
  | { type: "read:export" };

/** What has been read so far, for the bot to report. */
export interface ReadSummary {
  tables: number;
  readAt: string;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/** The page bot: scanning (first read of this page), ready (data read), idle (paused, nothing read yet, or a problem). */
export type BotState = "scanning" | "ready" | "idle";
export interface BotStatus {
  state: BotState;
  text?: string;
}

/** What the latest read produced; kept in chrome.storage.session (memory only, cleared when the browser closes). */
export interface ChatSession {
  datasetId: string;
  backendUrl: string;
  toolOrigins: string[];
  readAt: string;
}

const KEY = "chatSession";

export async function saveChatSession(s: ChatSession): Promise<void> {
  await chrome.storage.session.set({ [KEY]: s });
}

export async function clearChatSession(): Promise<void> {
  await chrome.storage.session.remove(KEY);
}

export async function loadChatSession(): Promise<ChatSession | null> {
  const stored = await chrome.storage.session.get(KEY);
  return (stored[KEY] as ChatSession | undefined) ?? null;
}

export const OVERLAY_SCRIPT_ID = "chat-overlay";

/** Show the floating chat on every page of the tool's site from now on (only origins the user granted). */
async function registerOverlay(origins: string[]): Promise<void> {
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [OVERLAY_SCRIPT_ID] });
  if (origins.length === 0) {
    if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [OVERLAY_SCRIPT_ID] });
    return;
  }
  const matches = origins.map((o) => `${o}/*`);
  const script = { id: OVERLAY_SCRIPT_ID, matches, js: ["overlay.js"], runAt: "document_idle" as const, persistAcrossSessions: true };
  if (existing.length) await chrome.scripting.updateContentScripts([script]);
  else await chrome.scripting.registerContentScripts([script]);
}

const SITES = "sites";
/** Pauses automatic reading on every site; the data read so far stays. */
export const PAUSED = "paused";

/** Origins the user turned reading on for, e.g. "https://tool.example.com". */
export async function loadSites(): Promise<string[]> {
  return ((await chrome.storage.local.get(SITES))[SITES] as string[] | undefined) ?? [];
}

/** Turns automatic reading on or off for a site: the bot and reader run on its pages only while it is on. */
export async function setSiteEnabled(origin: string, on: boolean): Promise<string[]> {
  const sites = (await loadSites()).filter((s) => s !== origin).concat(on ? [origin] : []);
  await chrome.storage.local.set({ [SITES]: sites });
  await registerOverlay(sites);
  return sites;
}

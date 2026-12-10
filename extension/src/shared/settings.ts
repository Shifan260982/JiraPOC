import type { Settings } from "./types";
import { normaliseUrl } from "./urls";

export const DEFAULT_SETTINGS: Settings = {
  // Hosted test backend; set "Assistant server" to http://localhost:8001 in the options page to use a local one.
  backendUrl: "https://jirapoc-production.up.railway.app",
  dateOrder: "DMY",
};

const KEY = "settings";

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(KEY);
  const { backendUrl, dateOrder } = { ...DEFAULT_SETTINGS, ...(stored[KEY] as Partial<Settings> | undefined) };
  return { backendUrl, dateOrder };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ [KEY]: settings });
}

/** The host-permission pattern for a page or server address, e.g. "https://tool.example.com/*". */
export function originPattern(url: string): string | null {
  const n = normaliseUrl(url);
  return n ? `${new URL(n).origin}/*` : null;
}

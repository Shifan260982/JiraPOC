/**
 * Dev-only preview (npm run preview:ui): the real bot and automatic reader running on a mock single-page tool,
 * with the Chrome extension APIs stubbed and the service worker's message handler called directly. The backend
 * is reached through the Vite proxy. Not part of the extension build.
 */
import type { OverlayRequest } from "../src/shared/chat";

type Area = "local" | "session";
type Listener = (changes: Record<string, { newValue?: unknown }>, area: Area) => void;
const store: Record<Area, Record<string, unknown>> = {
  local: { sites: [location.origin], settings: { backendUrl: location.origin, dateOrder: "DMY" } },
  session: {},
};
const listeners: Listener[] = [];
const area = (name: Area) => ({
  get: async (key: string) => ({ [key]: store[name][key] }),
  set: async (items: Record<string, unknown>) => {
    Object.assign(store[name], items);
    const changes = Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { newValue: v }]));
    listeners.forEach((l) => l(changes, name));
  },
  remove: async (keys: string | string[]) => [keys].flat().forEach((k) => delete store[name][k]),
});

Object.assign(globalThis, {
  chrome: {
    storage: { local: area("local"), session: area("session"), onChanged: { addListener: (l: Listener) => listeners.push(l) } },
    runtime: { sendMessage: (msg: OverlayRequest) => handleMessage(msg, location.href) },
  },
});

const { handleMessage } = await import("../src/background/messages");
await import("../src/overlay/main");

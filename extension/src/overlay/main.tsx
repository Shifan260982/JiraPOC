import { createRoot } from "react-dom/client";
import { PAUSED, type BotStatus, type OverlayRequest, type ReadSummary, type Result } from "../shared/chat";
import type { PageResult, Reads } from "../shared/types";
import { ChatApp, type Send } from "./App";
import { startAutoRead } from "./autoread";
import css from "./overlay.css?inline";

const HOST_ID = "foresight-assistant-chat";

const send: Send = (req: OverlayRequest) =>
  chrome.runtime.sendMessage(req).catch(() => ({ ok: false, error: "The extension was reloaded. Refresh this page." }) as Result<never>);

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const readText = (n: number) => `I've read ${plural(n, "table")} on this site so far. Ask me anything about them.`;

function download(reads: Reads) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(reads, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `read-${reads.readAt.replace(/[:.]/g, "-")}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

async function mount() {
  const host = document.createElement("div");
  host.id = HOST_ID;
  document.documentElement.appendChild(host); // outside <body>, so the reader's change watcher ignores the bot
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = css;
  const mountPoint = document.createElement("div");
  shadow.append(style, mountPoint);
  const root = createRoot(mountPoint);

  let paused = Boolean((await chrome.storage.local.get(PAUSED))[PAUSED]);
  let hasData = false;
  let bot: BotStatus = { state: "scanning" };
  const show = (next: BotStatus) => {
    bot = next;
    render();
  };

  const earlier = await send<ReadSummary | null>({ type: "read:summary" });
  if (earlier.ok && earlier.data) {
    hasData = true;
    bot = { state: "ready", text: readText(earlier.data.tables) };
  }
  if (paused) bot = { state: "idle", text: "Reading is paused. What was read so far is kept." };

  const onRead = async (page: PageResult) => {
    if (page.tables.length === 0) {
      if (!hasData) show({ state: "idle", text: "There are no tables on this view yet. I'll read them as soon as they appear." });
      return;
    }
    if (!hasData) show({ state: "scanning" });
    const res = await send<ReadSummary>({ type: "read:view", url: location.href, title: page.title, tables: page.tables });
    if (!res.ok) {
      show({ state: "idle", text: res.error });
      throw new Error(res.error);
    }
    hasData = true;
    const text = readText(res.data.tables);
    if (bot.text !== text) show({ state: "ready", text }); // speak up only when something new was read
  };
  const reader = startAutoRead(onRead, () => paused);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !(PAUSED in changes)) return;
    paused = Boolean(changes[PAUSED].newValue);
    if (paused) show({ state: "idle", text: "Reading is paused. What was read so far is kept." });
    else reader.readNow();
  });

  function render() {
    root.render(
      <ChatApp send={send} openSignal={0} bot={bot} paused={paused}
        onTogglePause={() => void chrome.storage.local.set({ [PAUSED]: !paused })}
        onClear={async () => {
          await send({ type: "read:clear" });
          hasData = false;
          show({ state: "scanning" });
          reader.readNow();
        }}
        onDownload={async () => {
          const res = await send<Reads | null>({ type: "read:export" });
          if (res.ok && res.data) download(res.data);
        }} />,
    );
  }
  render();
}

// The popup injects this script again right after reading is turned on; mount once (the host is added before any await).
if (!document.getElementById(HOST_ID)) void mount();

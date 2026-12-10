import type { OverlayRequest } from "../shared/chat";
import { handleMessage } from "./messages";

// The bot in the tool's pages asks us: a content script cannot call the backend itself (page CORS).
chrome.runtime.onMessage.addListener((msg: OverlayRequest, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !sender.tab?.url) return false;
  handleMessage(msg, sender.tab.url).then(sendResponse, (e) => sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) }));
  return true; // keep the channel open for the async response
});

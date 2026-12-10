import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { loadSites, setSiteEnabled } from "../shared/chat";
import { loadSettings, originPattern } from "../shared/settings";
import type { Settings } from "../shared/types";
import { link, primary, secondary } from "../ui";
import "../ui.css";

/**
 * The toolbar icon's popup: turns automatic reading on or off for the site in the current tab. It exists only
 * because Chrome asks for site access from a click on an extension page; everything else is on the page's bot.
 */
function Popup() {
  const [tab, setTab] = useState<chrome.tabs.Tab | null>(null);
  const [sites, setSites] = useState<string[] | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      setTab((await chrome.tabs.query({ active: true, currentWindow: true }))[0] ?? null);
      setSettings(await loadSettings());
      setSites(await loadSites());
    })();
  }, []);
  if (!sites || !settings) return null;

  const pattern = tab?.url ? originPattern(tab.url) : null;
  const site = pattern && tab?.url ? new URL(tab.url).origin : null;
  const on = !!site && sites.includes(site);

  const turnOn = async () => {
    if (!site || !pattern) return;
    // Must be the first await: Chrome only shows the permission prompt inside the click.
    const granted = await chrome.permissions.request({ origins: [pattern, originPattern(settings.backendUrl)!] });
    if (!granted) return setError("Reading needs access to this site and to the assistant server.");
    await setSiteEnabled(site, true);
    if (tab?.id) await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["overlay.js"] }).catch(() => undefined);
    window.close();
  };

  const turnOff = async () => {
    if (!site || !pattern) return;
    setSites(await setSiteEnabled(site, false));
    // Keep access to the server if it lives on this same site (a local test setup).
    if (pattern !== originPattern(settings.backendUrl)) await chrome.permissions.remove({ origins: [pattern] }).catch(() => false);
  };

  return (
    <main className="w-80 space-y-3 p-4">
      <h1 className="text-base font-semibold">Jira Reporting Assistant</h1>
      {!site ? (
        <p className="text-sm text-muted">Open a page of the tool, then click this icon again.</p>
      ) : on ? (
        <>
          <p className="text-sm">Reading is on for <strong className="break-all">{new URL(site).host}</strong>. Use the assistant on the page to ask questions, pause reading, download or clear what was read.</p>
          <button type="button" className={secondary} onClick={() => void turnOff()}>Turn off for this site</button>
          <p className="text-xs text-muted">Reload the page afterwards to remove the assistant from it.</p>
        </>
      ) : (
        <>
          <p className="text-sm">Read <strong className="break-all">{new URL(site).host}</strong> automatically?</p>
          <p className="text-xs text-muted">
            Every page and tab you open on this site is read as you browse. Its tables go to the assistant server, and the parts needed for
            an answer go to an AI model (NVIDIA). What was read is kept until you close the browser or clear it. Only use this with the
            client's permission.
          </p>
          <button type="button" className={primary} onClick={() => void turnOn()}>Turn on for this site</button>
        </>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <p><button type="button" className={link} onClick={() => void chrome.runtime.openOptionsPage()}>Settings</button></p>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Popup /></StrictMode>);

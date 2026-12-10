import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { loadSettings, originPattern, saveSettings } from "../shared/settings";
import type { Settings } from "../shared/types";
import { input, primary } from "../ui";
import "../ui.css";

function Options() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => void loadSettings().then(setSettings), []);
  if (!settings) return null;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const pattern = originPattern(settings.backendUrl.trim());
    if (!pattern) return setMessage("Enter the server's web address, for example https://jirapoc-production.up.railway.app");
    // Must be the first await: Chrome only shows the permission prompt inside the click.
    if (!(await chrome.permissions.request({ origins: [pattern] }))) return setMessage("The extension needs access to the server to send it data.");
    await saveSettings({ ...settings, backendUrl: settings.backendUrl.trim().replace(/\/+$/, "") });
    setMessage("Saved. Pages read from now on go to this server.");
  };

  return (
    <main className="max-w-md space-y-4 p-5">
      <h1 className="text-base font-semibold">Jira Reporting Assistant settings</h1>
      <form className="space-y-4" onSubmit={(e) => void save(e)}>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Assistant server</span>
          <input className={input} value={settings.backendUrl} onChange={(e) => setSettings({ ...settings, backendUrl: e.target.value })}
            inputMode="url" autoComplete="off" required />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Dates in the tool</span>
          <select className={input} value={settings.dateOrder}
            onChange={(e) => setSettings({ ...settings, dateOrder: e.target.value as Settings["dateOrder"] })}>
            <option value="DMY">Day first (20/11)</option>
            <option value="MDY">Month first (11/20)</option>
          </select>
        </label>
        <button type="submit" className={primary}>Save</button>
        {message && <p role="status" className="text-sm text-ink-2">{message}</p>}
      </form>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Options /></StrictMode>);

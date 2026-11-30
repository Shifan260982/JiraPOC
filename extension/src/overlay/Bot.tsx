import type { BotStatus } from "../shared/chat";

function Face({ back }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 64 72" className={back ? "face back" : "face"} aria-hidden="true">
      <line x1="32" y1="5" x2="32" y2="13" className="stroke" />
      <circle cx="32" cy="5" r="3.5" className="bulb" />
      <rect x="9" y="13" width="46" height="34" rx="13" className="shell" />
      {back ? (
        <g className="stroke vent">
          <line x1="22" y1="25" x2="42" y2="25" />
          <line x1="22" y1="30" x2="42" y2="30" />
          <line x1="22" y1="35" x2="42" y2="35" />
        </g>
      ) : (
        <>
          <rect x="15" y="20" width="34" height="20" rx="10" className="visor" />
          <g className="eyes">
            <rect x="21.5" y="25.5" width="7" height="9" rx="3.5" />
            <rect x="35.5" y="25.5" width="7" height="9" rx="3.5" />
          </g>
        </>
      )}
      <rect x="18" y="50" width="28" height="18" rx="8" className="shell" />
      {!back && <circle cx="32" cy="59" r="2.5" className="bulb" />}
      <path d="M18 56c-4 0-6 2-7 5M46 56c4 0 6 2 7 5" className="stroke arm" />
    </svg>
  );
}

/**
 * The assistant's mascot. Turns its back to scan the page, dives into the site while other pages are read, and
 * pops back out when the data is ready. Clicking it opens the chat once there is data.
 */
export function Bot({ status, perched, bubble, onActivate, onToggleBubble }: {
  status: BotStatus;
  perched: boolean;
  bubble: boolean;
  onActivate: () => void;
  onToggleBubble: () => void;
}) {
  const { state, text } = status;
  const canChat = state === "ready" || state === "idle";
  return (
    <div className={`bot-row ${perched ? "perched" : ""}`}>
      {state === "scanning" && <div className="scan" aria-hidden="true"><span /></div>}
      {bubble && text && state !== "away" && (
        <div className="bubble" role="status">
          <p>{text}</p>
          {canChat
            ? <button type="button" className="bubble-cta" onClick={onActivate}>Ask a question</button>
            : <button type="button" className="bubble-x" onClick={onToggleBubble} aria-label="Hide message">×</button>}
        </div>
      )}
      <button type="button" className={`bot ${state}`} onClick={canChat ? onActivate : onToggleBubble}
        aria-label={canChat ? "Ask the project assistant" : text ?? "Project assistant"}
        tabIndex={state === "away" ? -1 : 0}>
        <span className="card">
          <Face />
          <Face back />
        </span>
      </button>
    </div>
  );
}

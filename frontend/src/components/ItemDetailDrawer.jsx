import { useEffect } from "react";
import { ArrowRight, Calendar, Clock, Lock, MapPin, Tag, X } from "lucide-react";
import {
  findPotentialMatches,
  formatDate,
  formatDateTime,
  formatTime,
} from "../utils/itemHelpers";

export function ItemDetailDrawer({
  item,
  oppositeItems,
  onSelectItem,
  onClose,
}) {
  useEffect(() => {
    if (!item) return undefined;
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const isLost = item.type === "lost";
  const potentialMatches = findPotentialMatches(item, oppositeItems, 3);

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-item-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer">
        <div className="drawer-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
              <span className={`badge ${isLost ? "badge-lost" : "badge-found"}`}>
                <span className="badge-dot" aria-hidden="true" />
                {isLost ? "Lost" : "Found"}
              </span>
              <span className="mono" style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                #{item.displayCode}
              </span>
              {item.status && (
                <span className="badge badge-neutral" style={{ textTransform: "capitalize" }}>
                  {item.status}
                </span>
              )}
            </div>
            <h2 id="drawer-item-title" style={{ margin: 0, fontSize: "18px", fontWeight: 700 }}>
              {item.item_name}
            </h2>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close item details"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div style={{ marginBottom: "16px" }}>
            <div className="detail-label" style={{ marginBottom: "5px" }}>
              Description
            </div>
            <p style={{ margin: 0, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              {item.description || "No description provided."}
            </p>
          </div>

          <div className="detail-grid">
            <div>
              <div className="detail-label">Category</div>
              <div className="detail-value" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Tag size={13} color="var(--ink-muted)" />
                {item.category || "—"}
              </div>
            </div>
            <div>
              <div className="detail-label">Location</div>
              <div className="detail-value" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <MapPin size={13} color="var(--ink-muted)" />
                {item.location || "—"}
              </div>
            </div>
            <div>
              <div className="detail-label">{isLost ? "Date Lost" : "Date Found"}</div>
              <div className="detail-value tabular" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Calendar size={13} color="var(--ink-muted)" />
                {formatDate(item.eventDate)}
              </div>
            </div>
            <div>
              <div className="detail-label">{isLost ? "Approximate Time" : "Time Found"}</div>
              <div className="detail-value tabular" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Clock size={13} color="var(--ink-muted)" />
                {formatTime(item.eventTime)}
              </div>
            </div>
            <div>
              <div className="detail-label">Brand</div>
              <div className="detail-value">{item.brand || "Not specified"}</div>
            </div>
            <div>
              <div className="detail-label">Colour</div>
              <div className="detail-value">{item.colour || "Not specified"}</div>
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <div className="detail-label">Reported On</div>
              <div className="detail-value tabular">
                {item.created_at ? formatDateTime(item.created_at) : "—"}
              </div>
            </div>
          </div>

          <div className="private-box" style={{ marginBottom: "20px" }}>
            <div className="private-box-header">
              <Lock size={13} />
              Ownership Verification
            </div>
            <p className="private-box-note" style={{ marginBottom: 0 }}>
              Any private distinguishing details submitted with this report are kept confidential and used only during handoff verification.
            </p>
          </div>

          {potentialMatches.length > 0 && (
            <div>
              <div className="detail-label" style={{ marginBottom: "6px" }}>
                Related {isLost ? "Found" : "Lost"} Reports
              </div>
              <div className="match-list">
                {potentialMatches.map(({ item: match, reasons }) => (
                  <button
                    key={`${match.type}-${match.recordId}`}
                    type="button"
                    className="match-row"
                    onClick={() => onSelectItem(match)}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span className={`badge ${match.type === "lost" ? "badge-lost" : "badge-found"}`}>
                          <span className="badge-dot" aria-hidden="true" />
                          {match.displayCode}
                        </span>
                        <span style={{ fontWeight: 600, fontSize: "13.5px" }}>{match.item_name}</span>
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--ink-muted)", marginTop: "4px" }}>
                        {match.location} · {formatDate(match.eventDate)} · {reasons.join(", ")}
                      </div>
                    </div>
                    <ArrowRight size={15} color="var(--ink-muted)" style={{ flexShrink: 0, marginTop: "2px" }} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

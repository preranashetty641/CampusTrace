
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Clock,
  Lock,
  MapPin,
  Tag,
  X,
  Sparkles,
  LoaderCircle,
  CheckCircle,
  XCircle,
} from "lucide-react";

import { api } from "../services/api";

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
  const [matchingPair, setMatchingPair] = useState(null);
  const [matchResult, setMatchResult] = useState(null);
  const [matchError, setMatchError] = useState("");

  const [decisionLoading, setDecisionLoading] = useState(false);
  const [decisionError, setDecisionError] = useState("");

  useEffect(() => {
    setMatchingPair(null);
    setMatchResult(null);
    setMatchError("");
    setDecisionLoading(false);
    setDecisionError("");
  }, [item?.type, item?.recordId]);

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

  const potentialMatches = findPotentialMatches(
    item,
    oppositeItems,
    3
  );

  async function handleRunMatch(match) {
    const lostItemId =
      item.type === "lost" ? item.recordId : match.recordId;

    const foundItemId =
      item.type === "found" ? item.recordId : match.recordId;

    const pairKey = `${lostItemId}-${foundItemId}`;

    setMatchingPair(pairKey);
    setMatchResult(null);
    setMatchError("");
    setDecisionError("");

    try {
      const response = await api.createMatch({
        lost_item_id: Number(lostItemId),
        found_item_id: Number(foundItemId),
      });

      setMatchResult({
        pairKey,
        ...response.match,
      });
    } catch (error) {
      setMatchError(
        error.message || "AI matching failed. Please try again."
      );
    } finally {
      setMatchingPair(null);
    }
  }

  async function handleMatchDecision(decision) {
    if (
      !matchResult?.match_id ||
      matchResult.match_status !== "pending" ||
      decisionLoading
    ) {
      return;
    }

    setDecisionLoading(true);
    setDecisionError("");

    try {
      const response = await api.updateMatchDecision({
        match_id: Number(matchResult.match_id),
        decision,
      });

      setMatchResult((previous) => ({
        ...previous,
        match_status: response.match.match_status,
      }));
    } catch (error) {
      setDecisionError(
        error.message || "Could not update the match decision."
      );
    } finally {
      setDecisionLoading(false);
    }
  }

  function formatScore(value) {
    if (value === null || value === undefined) return "Not available";
    return `${Number(value).toFixed(2)}%`;
  }

  function getAssessmentStyle(assessment) {
    if (assessment === "High Match") {
      return {
        background: "#e8f5e9",
        color: "#236b35",
      };
    }

    if (assessment === "Possible Match") {
      return {
        background: "#fff4d6",
        color: "#8a6200",
      };
    }

    return {
      background: "#fcebea",
      color: "#a33a32",
    };
  }

  function getWorkflowStyle(status) {
    if (status === "accepted") {
      return {
        background: "#e8f5e9",
        color: "#236b35",
      };
    }

    if (status === "rejected") {
      return {
        background: "#fcebea",
        color: "#a33a32",
      };
    }

    return {
      background: "#fff4d6",
      color: "#8a6200",
    };
  }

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
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "6px",
              }}
            >
              <span className={`badge ${isLost ? "badge-lost" : "badge-found"}`}>
                <span className="badge-dot" aria-hidden="true" />
                {isLost ? "Lost" : "Found"}
              </span>

              <span
                className="mono"
                style={{ fontSize: "12px", color: "var(--ink-muted)" }}
              >
                #{item.displayCode}
              </span>

              {item.status && (
                <span
                  className="badge badge-neutral"
                  style={{ textTransform: "capitalize" }}
                >
                  {item.status}
                </span>
              )}
            </div>

            <h2
              id="drawer-item-title"
              style={{ margin: 0, fontSize: "18px", fontWeight: 700 }}
            >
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

            <p
              style={{
                margin: 0,
                color: "var(--ink-secondary)",
                lineHeight: 1.6,
              }}
            >
              {item.description || "No description provided."}
            </p>
          </div>

          <div className="detail-grid">
            <div>
              <div className="detail-label">Category</div>
              <div
                className="detail-value"
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <Tag size={13} color="var(--ink-muted)" />
                {item.category || "—"}
              </div>
            </div>

            <div>
              <div className="detail-label">Location</div>
              <div
                className="detail-value"
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <MapPin size={13} color="var(--ink-muted)" />
                {item.location || "—"}
              </div>
            </div>

            <div>
              <div className="detail-label">
                {isLost ? "Date Lost" : "Date Found"}
              </div>
              <div
                className="detail-value tabular"
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <Calendar size={13} color="var(--ink-muted)" />
                {formatDate(item.eventDate)}
              </div>
            </div>

            <div>
              <div className="detail-label">
                {isLost ? "Approximate Time" : "Time Found"}
              </div>
              <div
                className="detail-value tabular"
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <Clock size={13} color="var(--ink-muted)" />
                {formatTime(item.eventTime)}
              </div>
            </div>

            <div>
              <div className="detail-label">Brand</div>
              <div className="detail-value">
                {item.brand || "Not specified"}
              </div>
            </div>

            <div>
              <div className="detail-label">Colour</div>
              <div className="detail-value">
                {item.colour || "Not specified"}
              </div>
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
              Any private distinguishing details submitted with this report
              are kept confidential and used only during handoff verification.
            </p>
          </div>

          {potentialMatches.length > 0 && (
            <div>
              <div className="detail-label" style={{ marginBottom: "6px" }}>
                Related {isLost ? "Found" : "Lost"} Reports
              </div>

              <p
                style={{
                  fontSize: "12px",
                  color: "var(--ink-muted)",
                  margin: "0 0 10px",
                }}
              >
                Run AI matching to calculate the similarity between these
                reports.
              </p>

              <div className="match-list">
                {potentialMatches.map(({ item: match, reasons }) => {
                  const lostId =
                    item.type === "lost" ? item.recordId : match.recordId;

                  const foundId =
                    item.type === "found" ? item.recordId : match.recordId;

                  const pairKey = `${lostId}-${foundId}`;

                  const isMatching = matchingPair === pairKey;
                  const isResultForThisPair =
                    matchResult?.pairKey === pairKey;

                  return (
                    <div key={`${match.type}-${match.recordId}`}>
                      <button
                        type="button"
                        className="match-row"
                        onClick={() => onSelectItem(match)}
                        style={{ width: "100%" }}
                      >
                        <div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <span
                              className={`badge ${
                                match.type === "lost"
                                  ? "badge-lost"
                                  : "badge-found"
                              }`}
                            >
                              <span className="badge-dot" aria-hidden="true" />
                              {match.displayCode}
                            </span>

                            <span
                              style={{
                                fontWeight: 600,
                                fontSize: "13.5px",
                              }}
                            >
                              {match.item_name}
                            </span>
                          </div>

                          <div
                            style={{
                              fontSize: "12px",
                              color: "var(--ink-muted)",
                              marginTop: "4px",
                            }}
                          >
                            {match.location} · {formatDate(match.eventDate)} ·{" "}
                            {reasons.join(", ")}
                          </div>
                        </div>

                        <ArrowRight
                          size={15}
                          color="var(--ink-muted)"
                          style={{ flexShrink: 0, marginTop: "2px" }}
                        />
                      </button>

                      <button
                        type="button"
                        disabled={matchingPair !== null}
                        onClick={() => handleRunMatch(match)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "7px",
                          marginTop: "8px",
                          padding: "8px 12px",
                          borderRadius: "8px",
                          border: "1px solid var(--border-subtle)",
                          background: "var(--bg-surface)",
                          color: "var(--ink-primary)",
                          fontWeight: 600,
                          fontSize: "12px",
                          cursor: matchingPair !== null ? "not-allowed" : "pointer",
                          opacity: matchingPair !== null && !isMatching ? 0.55 : 1,
                        }}
                      >
                        {isMatching ? (
                          <>
                            <LoaderCircle size={14} />
                            Analysing...
                          </>
                        ) : (
                          <>
                            <Sparkles size={14} />
                            Run AI Match
                          </>
                        )}
                      </button>

                      {isResultForThisPair && (
                        <div
                          style={{
                            marginTop: "10px",
                            padding: "13px",
                            borderRadius: "10px",
                            border: "1px solid var(--border-subtle)",
                            background: "var(--bg-surface)",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              marginBottom: "12px",
                            }}
                          >
                            <strong style={{ fontSize: "13px" }}>
                              AI Matching Result
                            </strong>

                            <span
                              style={{
                                ...getAssessmentStyle(matchResult.ai_assessment),
                                padding: "5px 9px",
                                borderRadius: "20px",
                                fontSize: "11px",
                                fontWeight: 700,
                              }}
                            >
                              {matchResult.ai_assessment}
                            </span>
                          </div>

                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1fr",
                              gap: "12px",
                            }}
                          >
                            <div>
                              <div className="detail-label">
                                Text Similarity
                              </div>
                              <strong>
                                {formatScore(matchResult.text_similarity)}
                              </strong>
                            </div>

                            <div>
                              <div className="detail-label">
                                Overall Similarity
                              </div>
                              <strong>
                                {formatScore(matchResult.overall_similarity)}
                              </strong>
                            </div>

                            <div>
                              <div className="detail-label">
                                Image Similarity
                              </div>
                              <strong>
                                {formatScore(matchResult.image_similarity)}
                              </strong>
                            </div>

                            <div>
                              <div className="detail-label">
                                Workflow Status
                              </div>
                              <strong
                                style={{
                                  ...getWorkflowStyle(matchResult.match_status),
                                  display: "inline-block",
                                  padding: "4px 8px",
                                  borderRadius: "6px",
                                  textTransform: "capitalize",
                                  fontSize: "12px",
                                }}
                              >
                                {matchResult.match_status}
                              </strong>
                            </div>
                          </div>

                          {matchResult.match_status === "pending" && (
                            <div
                              style={{
                                display: "flex",
                                gap: "9px",
                                marginTop: "16px",
                              }}
                            >
                              <button
                                type="button"
                                disabled={decisionLoading}
                                onClick={() => handleMatchDecision("accepted")}
                                style={{
                                  flex: 1,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                  padding: "10px",
                                  border: "none",
                                  borderRadius: "8px",
                                  background: "#236b35",
                                  color: "#ffffff",
                                  fontWeight: 600,
                                  cursor: decisionLoading ? "not-allowed" : "pointer",
                                  opacity: decisionLoading ? 0.6 : 1,
                                }}
                              >
                                {decisionLoading ? (
                                  <LoaderCircle size={15} />
                                ) : (
                                  <CheckCircle size={15} />
                                )}
                                Accept
                              </button>

                              <button
                                type="button"
                                disabled={decisionLoading}
                                onClick={() => handleMatchDecision("rejected")}
                                style={{
                                  flex: 1,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                  padding: "10px",
                                  border: "1px solid #c94b45",
                                  borderRadius: "8px",
                                  background: "#ffffff",
                                  color: "#a33a32",
                                  fontWeight: 600,
                                  cursor: decisionLoading ? "not-allowed" : "pointer",
                                  opacity: decisionLoading ? 0.6 : 1,
                                }}
                              >
                                <XCircle size={15} />
                                Reject
                              </button>
                            </div>
                          )}

                          {decisionLoading && (
                            <p
                              style={{
                                fontSize: "11px",
                                color: "var(--ink-muted)",
                                margin: "8px 0 0",
                              }}
                            >
                              Updating match decision...
                            </p>
                          )}

                          {decisionError && (
                            <p
                              role="alert"
                              style={{
                                color: "#b42318",
                                fontSize: "12px",
                                marginTop: "10px",
                              }}
                            >
                              {decisionError}
                            </p>
                          )}

                          <p
                            style={{
                              fontSize: "11px",
                              color: "var(--ink-muted)",
                              margin: "12px 0 0",
                              lineHeight: 1.5,
                            }}
                          >
                            AI similarity is an indication for review, not
                            proof of ownership. Verify ownership privately
                            before returning an item. The first authorized
                            decision is final.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {matchError && (
                <p
                  role="alert"
                  style={{
                    color: "#b42318",
                    fontSize: "12px",
                    marginTop: "10px",
                  }}
                >
                  {matchError}
                </p>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

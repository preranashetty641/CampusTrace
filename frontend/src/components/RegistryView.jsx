
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Inbox,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { formatDate, formatTime } from "../utils/itemHelpers";

export function RegistryView({
  lostItems,
  foundItems,
  loading,
  error,
  onRefresh,
  onSelectItem,
  onNavigate,
  userFilterId = null,
  pageTitle = "Campus Lost & Found Registry",
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState("table");

  const scopedLost = useMemo(() => {
    if (!userFilterId) return lostItems;
    return lostItems.filter(
      (item) => Number(item.user_id) === Number(userFilterId)
    );
  }, [lostItems, userFilterId]);

  const scopedFound = useMemo(() => {
    if (!userFilterId) return foundItems;
    return foundItems.filter(
      (item) => Number(item.user_id) === Number(userFilterId)
    );
  }, [foundItems, userFilterId]);

  const allCategories = useMemo(() => {
    const set = new Set();

    [...scopedLost, ...scopedFound].forEach((item) => {
      if (item.category) set.add(item.category);
    });

    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [scopedLost, scopedFound]);

  const filteredItems = useMemo(() => {
    let combined = [];

    if (typeFilter === "all") {
      combined = [...scopedLost, ...scopedFound];
    } else if (typeFilter === "lost") {
      combined = [...scopedLost];
    } else {
      combined = [...scopedFound];
    }

    if (categoryFilter !== "all") {
      combined = combined.filter(
        (item) => item.category === categoryFilter
      );
    }

    const q = query.trim().toLowerCase();

    if (q) {
      combined = combined.filter((item) => {
        const haystack = [
          item.displayCode,
          item.item_name,
          item.category,
          item.brand,
          item.colour,
          item.location,
          item.description,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return haystack.includes(q);
      });
    }

    combined.sort((a, b) => {
      const aDate = a.created_at || a.eventDate || "";
      const bDate = b.created_at || b.eventDate || "";

      if (sortOrder === "oldest") {
        return aDate.localeCompare(bDate);
      }

      if (sortOrder === "event") {
        return (b.eventDate || "").localeCompare(a.eventDate || "");
      }

      return bDate.localeCompare(aDate);
    });

    return combined;
  }, [
    scopedLost,
    scopedFound,
    typeFilter,
    categoryFilter,
    query,
    sortOrder,
  ]);

  return (
    <section>
      <div className="registry-intro">
        <div className="registry-intro-copy">
          <h1 className="page-title">{pageTitle}</h1>
        </div>

        <div className="registry-intro-aside">
          <div className="registry-stats" aria-label="Report totals">
            <div className="registry-stat">
              <span className="registry-stat-number">
                {scopedLost.length}
              </span>
              <span className="registry-stat-label">Lost reports</span>
            </div>

            <span className="registry-stat-divider" aria-hidden="true" />

            <div className="registry-stat">
              <span className="registry-stat-number">
                {scopedFound.length}
              </span>
              <span className="registry-stat-label">Found reports</span>
            </div>
          </div>

          <div className="page-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate("report-lost")}
            >
              <Plus size={15} />
              Report a lost item
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate("report-found")}
            >
              <Plus size={15} />
              Report a found item
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="banner banner-warning">
          <div className="banner-content">
            <AlertTriangle size={16} className="banner-icon" />
            <div>
              <span className="banner-title">Unable to load registry</span>
              <p className="banner-text">{error}</p>
            </div>
          </div>

          <div className="banner-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onRefresh}
            >
              Retry
            </button>
          </div>
        </div>
      )}

      <div className="panel">
        <div className="toolbar">
          <div
            className="segmented"
            role="tablist"
            aria-label="Filter by report type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={typeFilter === "all"}
              className={`segmented-btn ${
                typeFilter === "all" ? "active" : ""
              }`}
              onClick={() => setTypeFilter("all")}
            >
              All <span className="mono">{scopedLost.length + scopedFound.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={typeFilter === "lost"}
              className={`segmented-btn ${
                typeFilter === "lost" ? "active" : ""
              }`}
              onClick={() => setTypeFilter("lost")}
            >
              Lost <span className="mono">{scopedLost.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={typeFilter === "found"}
              className={`segmented-btn ${
                typeFilter === "found" ? "active" : ""
              }`}
              onClick={() => setTypeFilter("found")}
            >
              Found <span className="mono">{scopedFound.length}</span>
            </button>
          </div>

          <div className="toolbar-controls">
            <div className="search-box">
              <Search size={14} className="search-icon" />

              <input
                type="search"
                className="input input-search"
                placeholder="Search item, location, or #ID..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search registry"
              />
            </div>

            <select
              className="select select-compact"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>

              {allCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              className="select select-compact"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              aria-label="Sort reports"
            >
              <option value="newest">Newest logged</option>
              <option value="event">Latest incident date</option>
              <option value="oldest">Oldest logged</option>
            </select>

            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={onRefresh}
              disabled={loading}
              title="Refresh registry"
              aria-label="Refresh registry"
            >
              <RefreshCw size={14} />
            </button>

            <div
              className="view-toggle"
              role="group"
              aria-label="Display layout"
            >
              <button
                type="button"
                className={`view-toggle-btn ${
                  viewMode === "table" ? "active" : ""
                }`}
                onClick={() => setViewMode("table")}
                title="Table view"
                aria-label="Table view"
              >
                <List size={15} />
              </button>

              <button
                type="button"
                className={`view-toggle-btn ${
                  viewMode === "cards" ? "active" : ""
                }`}
                onClick={() => setViewMode("cards")}
                title="Card view"
                aria-label="Card view"
              >
                <LayoutGrid size={15} />
              </button>
            </div>
          </div>
        </div>

        {loading && filteredItems.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">Loading registry...</p>
            <p className="empty-desc">
              Fetching active lost and found reports.
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Inbox size={18} />
            </div>

            <h3 className="empty-title">
              {query || categoryFilter !== "all" || typeFilter !== "all"
                ? "No matching reports"
                : userFilterId
                ? "No reports submitted yet"
                : "No items reported yet"}
            </h3>

            <p className="empty-desc">
              {query || categoryFilter !== "all" || typeFilter !== "all"
                ? "Try adjusting your search or clearing active filters."
                : "Lost and found items submitted on campus will appear here."}
            </p>

            {(query || categoryFilter !== "all" || typeFilter !== "all") && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setQuery("");
                  setCategoryFilter("all");
                  setTypeFilter("all");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : viewMode === "table" ? (
          <div className="table-wrap">
            <table className="registry-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Item</th>
                  <th>Category</th>
                  <th>Details</th>
                  <th>Location</th>
                  <th>Date</th>
                </tr>
              </thead>

              <tbody>
                {filteredItems.map((item) => (
                  <tr
                    key={`${item.type}-${item.recordId}`}
                    onClick={() => onSelectItem(item)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectItem(item);
                      }
                    }}
                  >
                    <td>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "4px",
                          alignItems: "flex-start",
                        }}
                      >
                        <span
                          className={`badge ${
                            item.type === "lost" ? "badge-lost" : "badge-found"
                          }`}
                        >
                          <span className="badge-dot" aria-hidden="true" />
                          {item.type === "lost" ? "Lost" : "Found"}
                        </span>

                        <span
                          className="mono"
                          style={{
                            fontSize: "11.5px",
                            color: "var(--ink-muted)",
                          }}
                        >
                          #{item.displayCode}
                        </span>
                      </div>
                    </td>

                    <td>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          minWidth: "180px",
                        }}
                      >
                        {item.image_url && (
                          <img
                            src={item.image_url}
                            alt={item.item_name || "Reported item"}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                            style={{
                              width: "64px",
                              height: "64px",
                              objectFit: "cover",
                              borderRadius: "8px",
                              border: "1px solid var(--border)",
                              flexShrink: 0,
                            }}
                          />
                        )}

                        <div style={{ minWidth: 0 }}>
                          <span className="item-cell-title">
                            {item.item_name}
                          </span>

                          <span className="item-cell-desc">
                            {item.description}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="badge badge-neutral">
                        {item.category}
                      </span>
                    </td>
c
                    <td>
                      <div className="item-meta-line">
                        {item.brand || "—"}
                      </div>
                      <div className="item-meta-sub">
                        {item.colour || "—"}
                      </div>
                    </td>

                    <td>
                      <div className="item-meta-line">{item.location}</div>
                    </td>

                    <td className="tabular">
                      <div className="item-meta-line">
                        {formatDate(item.eventDate)}
                      </div>
                      <div className="item-meta-sub">
                        {formatTime(item.eventTime)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="cards-grid">
            {filteredItems.map((item) => (
              <button
                key={`${item.type}-${item.recordId}`}
                type="button"
                className="item-card"
                onClick={() => onSelectItem(item)}
              >
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.item_name || "Reported item"}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                    style={{
                      width: "100%",
                      height: "180px",
                      objectFit: "cover",
                      borderRadius: "10px",
                      marginBottom: "12px",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "100%",
                      height: "100px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "var(--surface-muted, #f3f0e9)",
                      borderRadius: "10px",
                      marginBottom: "12px",
                      color: "var(--ink-muted)",
                      fontSize: "13px",
                    }}
                  >
                    No image uploaded
                  </div>
                )}

                <div className="item-card-top">
                  <span
                    className={`badge ${
                      item.type === "lost" ? "badge-lost" : "badge-found"
                    }`}
                  >
                    <span className="badge-dot" aria-hidden="true" />
                    {item.type === "lost" ? "Lost" : "Found"}
                  </span>

                  <span
                    className="mono"
                    style={{
                      fontSize: "11.5px",
                      color: "var(--ink-muted)",
                    }}
                  >
                    #{item.displayCode}
                  </span>
                </div>

                <div>
                  <h3 className="item-card-title">{item.item_name}</h3>

                  <p
                    className="item-card-desc"
                    style={{ marginTop: "4px" }}
                  >
                    {item.description}
                  </p>
                </div>

                <div className="item-card-specs">
                  <span className="spec-tag">{item.category}</span>
                  {item.brand && <span className="spec-tag">{item.brand}</span>}
                  {item.colour && <span className="spec-tag">{item.colour}</span>}
                </div>

                <div className="item-card-footer">
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.location}
                  </span>

                  <span className="tabular" style={{ flexShrink: 0 }}>
                    {formatDate(item.eventDate)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

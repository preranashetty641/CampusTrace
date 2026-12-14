import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./services/api";
import { Navbar } from "./components/Navbar";
import { RegistryView } from "./components/RegistryView";
import { ReportFormView } from "./components/ReportFormView";
import { AuthView } from "./components/AuthView";
import { ItemDetailDrawer } from "./components/ItemDetailDrawer";

const SESSION_STORAGE_KEY = "campustrace_user_session";

function loadStoredUser() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    return parsed?.user_id ? parsed : null;
  } catch {
    return null;
  }
}

function getRecordId(item) {
  return Number(item?.recordId ?? item?.item_id ?? item?.id);
}

export default function App() {
  const [user, setUser] = useState(loadStoredUser);
  const [activeView, setActiveView] = useState("registry");
  const [authMode, setAuthMode] = useState("login");

  const [lostItems, setLostItems] = useState([]);
  const [foundItems, setFoundItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [itemsError, setItemsError] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);

  const [matchingItemId, setMatchingItemId] = useState(null);
  const [matchResultsByItem, setMatchResultsByItem] = useState({});
  const [matchErrorsByItem, setMatchErrorsByItem] = useState({});

 const fetchAllData = useCallback(async () => {
  setLoadingItems(true);
  setItemsError("");

  try {
    const [lost, found] = await Promise.all([
      api.getLostItems(),
      api.getFoundItems(),
    ]);

    setLostItems(Array.isArray(lost) ? lost : []);
    setFoundItems(Array.isArray(found) ? found : []);
  } catch (err) {
    setItemsError(err.message || "Unable to connect to the registry server.");
  } finally {
    setLoadingItems(false);
  }
}, []);

useEffect(() => {
  fetchAllData();
}, [fetchAllData]);
  function handleNavigate(view, options = {}) {
    if (options.authMode) {
      setAuthMode(options.authMode);
    }

    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleAuthenticated(nextUser) {
    setUser(nextUser);

    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextUser));
    } catch {
      // Ignore storage quota errors.
    }

    setActiveView("registry");
  }

  function handleSignOut() {
    setUser(null);

    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }

    if (activeView === "my-reports") {
      setActiveView("registry");
    }
  }

  async function handleRunAiMatch(item) {
    if (!user?.user_id) {
      handleNavigate("auth", { authMode: "login" });
      return;
    }

    const itemKey = `${item.type}-${item.recordId}`;
    const candidates = item.type === "lost" ? foundItems : lostItems;

    if (!candidates.length) {
      setMatchResultsByItem((previous) => ({
        ...previous,
        [itemKey]: [],
      }));
      setMatchErrorsByItem((previous) => ({
        ...previous,
        [itemKey]: "No opposite-type reports are available to compare.",
      }));
      return;
    }

    setMatchingItemId(itemKey);
    setMatchErrorsByItem((previous) => ({
      ...previous,
      [itemKey]: "",
    }));

   const results = [];
const errors = [];

try {
      for (const candidate of candidates) {
        const currentId = getRecordId(item);
        const candidateId = getRecordId(candidate);

        if (!Number.isFinite(currentId) || !Number.isFinite(candidateId)) {
          errors.push("A report has an invalid item ID and was skipped.");
          continue;
        }

        const lostItemId =
          item.type === "lost" ? currentId : candidateId;
        const foundItemId =
          item.type === "found" ? currentId : candidateId;

        try {
          const response = await api.createMatch({
            lost_item_id: lostItemId,
            found_item_id: foundItemId,
          });

          const matchData = response?.match ?? response?.data ?? response;

          results.push({
            ...candidate,
            candidateItem: candidate,
            match: matchData,
          });
        } catch (err) {
          errors.push(
            err?.message || `Could not compare with report ${candidateId}.`
          );
        }
      }

      setMatchResultsByItem((previous) => ({
        ...previous,
        [itemKey]: results,
      }));

      setMatchErrorsByItem((previous) => ({
        ...previous,
        [itemKey]: errors.length
          ? `${errors.length} comparison(s) could not be completed. ${errors[0]}`
          : "",
      }));
    } finally {
      setMatchingItemId(null);
    }
  }

  const myReportsCount = useMemo(() => {
    if (!user?.user_id) return 0;

    return [...lostItems, ...foundItems].filter(
      (item) => Number(item.user_id) === Number(user.user_id)
    ).length;
  }, [lostItems, foundItems, user]);

  const oppositeItemsForDrawer = useMemo(() => {
    if (!selectedItem) return [];

    return selectedItem.type === "lost" ? foundItems : lostItems;
  }, [selectedItem, lostItems, foundItems]);

  const registryMatchProps = {
    onRunAiMatch: handleRunAiMatch,
    matchingItemId,
    matchResultsByItem,
    matchErrorsByItem,
  };

  return (
    <div className="app-shell">
      <Navbar
        activeView={activeView}
        onNavigate={handleNavigate}
        user={user}
        onSignOut={handleSignOut}
        myReportsCount={myReportsCount}
      />
      <main className="main-content">
        {activeView === "registry" && (
          <RegistryView
            lostItems={lostItems}
            foundItems={foundItems}
            loading={loadingItems}
            error={itemsError}
            onRefresh={fetchAllData}
            onSelectItem={setSelectedItem}
            onNavigate={handleNavigate}
            {...registryMatchProps}
          />
        )}

        {activeView === "my-reports" && (
          <RegistryView
            lostItems={lostItems}
            foundItems={foundItems}
            loading={loadingItems}
            error={itemsError}
            onRefresh={fetchAllData}
            onSelectItem={setSelectedItem}
            onNavigate={handleNavigate}
            userFilterId={user?.user_id ?? -1}
            pageTitle="My Reports"
            {...registryMatchProps}
          />
        )}

        {(activeView === "report-lost" || activeView === "report-found") && (
          <ReportFormView
            key={activeView}
            mode={activeView === "report-lost" ? "lost" : "found"}
            user={user}
            onModeChange={(nextView) => handleNavigate(nextView)}
            onSuccess={fetchAllData}
            onCancel={() => handleNavigate("registry")}
            onRequireAuth={() =>
              handleNavigate("auth", { authMode: "login" })
            }
          />
        )}

        {activeView === "auth" && (
          <AuthView
            key={authMode}
            initialMode={authMode}
            onAuthenticated={handleAuthenticated}
            onCancel={() => handleNavigate("registry")}
          />
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <span>CampusTrace · Campus Lost &amp; Found Registry</span>
          <span>University Property Recovery Portal</span>
        </div>
      </footer>

      <ItemDetailDrawer
        item={selectedItem}
        oppositeItems={oppositeItemsForDrawer}
        onSelectItem={setSelectedItem}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}

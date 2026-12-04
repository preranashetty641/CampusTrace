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

export default function App() {
  const [user, setUser] = useState(loadStoredUser);
  const [activeView, setActiveView] = useState("registry");
  const [authMode, setAuthMode] = useState("login");

  const [lostItems, setLostItems] = useState([]);
  const [foundItems, setFoundItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [itemsError, setItemsError] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);

  const fetchAllData = useCallback(async () => {
    setLoadingItems(true);
    setItemsError("");

    try {
      const [lost, found] = await Promise.all([
        api.getLostItems(),
        api.getFoundItems(),
      ]);
      setLostItems(lost);
      setFoundItems(found);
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
      // Ignore storage quota errors
    }
    setActiveView("registry");
  }

  function handleSignOut() {
    setUser(null);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    if (activeView === "my-reports") {
      setActiveView("registry");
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
            onRequireAuth={() => handleNavigate("auth", { authMode: "login" })}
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

import { LogIn, LogOut } from "lucide-react";

export function Navbar({
  activeView,
  onNavigate,
  user,
  onSignOut,
  myReportsCount,
}) {
  const initials = user?.full_name
    ? user.full_name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("")
    : "";

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-left">
          <button
            type="button"
            className="brand-button"
            onClick={() => onNavigate("registry")}
          >
            <span className="brand-name">CampusTrace</span>
          </button>

          <nav className="nav-links" aria-label="Primary">
            <button
              type="button"
              className={`nav-link ${activeView === "registry" ? "active" : ""}`}
              onClick={() => onNavigate("registry")}
            >
              Registry
            </button>
            <button
              type="button"
              className={`nav-link ${activeView === "report-lost" ? "active" : ""}`}
              onClick={() => onNavigate("report-lost")}
            >
              Report Lost
            </button>
            <button
              type="button"
              className={`nav-link ${activeView === "report-found" ? "active" : ""}`}
              onClick={() => onNavigate("report-found")}
            >
              Report Found
            </button>
            {user && (
              <button
                type="button"
                className={`nav-link ${activeView === "my-reports" ? "active" : ""}`}
                onClick={() => onNavigate("my-reports")}
              >
                My Reports
                {myReportsCount > 0 && (
                  <span className="nav-count">{myReportsCount}</span>
                )}
              </button>
            )}
          </nav>
        </div>

        <div className="topbar-right">
          {user ? (
            <>
              <div className="user-chip">
                <span className="user-avatar" aria-hidden="true">
                  {initials || "U"}
                </span>
                <span style={{ fontWeight: 500 }}>{user.full_name}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onSignOut}
                title="Sign out"
              >
                <LogOut size={14} />
                Sign out
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-signin"
              onClick={() => onNavigate("auth", { authMode: "login" })}
            >
              <LogIn size={16} strokeWidth={2} />
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

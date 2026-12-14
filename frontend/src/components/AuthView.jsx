
import { useState } from "react";
import { AlertCircle, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { api } from "../services/api";

export function AuthView({ initialMode = "login", onAuthenticated, onCancel }) {
  const [mode, setMode] = useState(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function switchMode(next) {
    setMode(next);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (mode === "register") {
      if (!fullName.trim()) {
        setError("Please enter your full name.");
        return;
      }

      if (password.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
      }
    } else if (!password) {
      setError("Please enter your password.");
      return;
    }

    setSubmitting(true);

    try {
      if (mode === "register") {
        const res = await api.registerUser({
          full_name: fullName.trim(),
          email: trimmedEmail,
          password,
        });

        onAuthenticated({
          user_id: res.user.user_id,
          full_name: res.user.full_name,
          email: res.user.email,
          role: res.user.role || "user",
          token: res.user.token,
        });
      } else {
        const res = await api.loginUser({
          email: trimmedEmail,
          password,
        });

        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-wrapper">
      <div style={{ marginBottom: "10px" }}>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onCancel}
          style={{ paddingLeft: "4px" }}
        >
          <ArrowLeft size={14} />
          Back to registry
        </button>
      </div>

      <div className="panel" style={{ overflow: "hidden" }}>
        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={`auth-tab ${mode === "login" ? "active" : ""}`}
            onClick={() => switchMode("login")}
          >
            Sign In
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            className={`auth-tab ${mode === "register" ? "active" : ""}`}
            onClick={() => switchMode("register")}
          >
            Create Account
          </button>
        </div>

        <form className="auth-body" onSubmit={handleSubmit} noValidate>
          <div style={{ marginBottom: "20px" }}>
            <h1
              style={{
                margin: 0,
                fontSize: "19px",
                fontWeight: 700,
                letterSpacing: "-0.02em",
              }}
            >
              {mode === "login"
                ? "Sign in to CampusTrace"
                : "Create your account"}
            </h1>
          </div>

          {error && (
            <div className="banner banner-error" style={{ marginBottom: "16px" }}>
              <div className="banner-content">
                <AlertCircle size={15} className="banner-icon" />
                <div>
                  <span className="banner-title">{error}</span>
                </div>
              </div>
            </div>
          )}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "15px",
            }}
          >
            {mode === "register" && (
              <div className="field">
                <label className="field-label" htmlFor="auth-fullname">
                  <span>
                    Full Name <span className="field-required">*</span>
                  </span>
                </label>

                <input
                  id="auth-fullname"
                  type="text"
                  className="input"
                  placeholder="e.g. Aarav Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="auth-email">
                <span>
                  Email Address <span className="field-required">*</span>
                </span>
              </label>

              <input
                id="auth-email"
                type="email"
                className="input"
                placeholder="name@campus.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="auth-password">
                <span>
                  Password <span className="field-required">*</span>
                </span>

                {mode === "register" && (
                  <span className="field-hint">Min. 8 characters</span>
                )}
              </label>

              <div className="input-with-action">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  className="input"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    mode === "register"
                      ? "new-password"
                      : "current-password"
                  }
                  required
                />

                <button
                  type="button"
                  className="input-action-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{
                marginTop: "6px",
                width: "100%",
                height: "40px",
              }}
            >
              {submitting
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "login"
                ? "Sign In"
                : "Create Account"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

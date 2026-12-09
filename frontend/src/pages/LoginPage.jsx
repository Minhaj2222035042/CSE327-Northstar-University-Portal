
import { useState } from "react";
import "./LoginPage.css";

export default function LoginPage({ onLogin }) {
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;
    setError("");

    if (!userId.trim() || !password) {
      setError("Please enter your ID and password.");
      return;
    }

    setLoading(true);

    try {
      await onLogin({ userId: userId.trim(), password, role: role || undefined });
    } catch (failure) {
      setError(failure.message || "Unable to sign in. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ns-login-page">
      <div className="ns-login-card">
        <div className="ns-login-brand">
          <h1>NORTHSTAR</h1>
          <p>University Portal</p>
        </div>

        <h2>Welcome back</h2>
        <p className="ns-login-subtitle">
          Sign in to access your academic portal.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="userId">University ID</label>
          <input
            id="userId"
            type="text"
            placeholder="Enter your university ID"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            autoComplete="username"
            required
          />

          <label htmlFor="password">Password</label>

          <div className="ns-password-field">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          <label htmlFor="role">Role</label>
          <select id="role" className="ns-login-role" value={role} onChange={e => setRole(e.target.value)}>
            <option value="">Use account role</option>
            <option>Student</option>
            <option>Faculty</option>
            <option>Admin</option>
          </select>

          {error && (
            <p className="ns-login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="ns-login-submit" disabled={loading} aria-busy={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="ns-login-footer">
          Student · Faculty · Admin
        </div>
      </div>
    </div>
  );
}


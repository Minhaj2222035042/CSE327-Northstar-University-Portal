import { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext } from "./authContext.js";
import { getCurrentUser, login, logout } from "../services/authService.js";
import { validateAuthenticatedUser } from "../services/authValidation.js";

const signedOutKey = "northstar.auth.signedOut";

function restorationSuppressed() {
  try {
    return localStorage.getItem(signedOutKey) === "1";
  } catch {
    return false;
  }
}

function setRestorationSuppressed(suppressed) {
  try {
    if (suppressed) localStorage.setItem(signedOutKey, "1");
    else localStorage.removeItem(signedOutKey);
  } catch {
    // Signing out locally still clears the current tab when browser storage is unavailable.
  }
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => !restorationSuppressed());
  const restoreRequest = useRef(null);
  const pendingLogout = useRef(null);

  const clearAuthenticatedUser = useCallback(() => {
    setRestorationSuppressed(true);
    restoreRequest.current?.abort();
    setUser(null);
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    restoreRequest.current = controller;

    async function restoreSession() {
      try {
        if (restorationSuppressed()) return;
        const response = await getCurrentUser(controller.signal);
        if (!controller.signal.aborted) setUser(validateAuthenticatedUser(response.user));
      } catch {
        if (!controller.signal.aborted) setUser(null);
      } finally {
        if (!controller.signal.aborted) setAuthLoading(false);
      }
    }
    queueMicrotask(() => {
      if (!controller.signal.aborted) void restoreSession();
    });
    return () => controller.abort();
  }, []);

  async function signIn(credentials) {
    await pendingLogout.current;
    const response = await login(credentials);
    const authenticatedUser = validateAuthenticatedUser(response.user);
    setRestorationSuppressed(false);
    setUser(authenticatedUser);
  }

  function signOut() {
    clearAuthenticatedUser();
    pendingLogout.current ??= logout().catch(() => {
      // The local sign-out remains in effect when the server cannot close its session.
    }).finally(() => {
      pendingLogout.current = null;
    });
  }

  return (
    <AuthContext.Provider value={{
      user, authLoading, isAuthenticated: Boolean(user), signIn, signOut, clearAuthenticatedUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

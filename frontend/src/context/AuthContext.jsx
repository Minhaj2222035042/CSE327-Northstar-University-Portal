import { useEffect, useState } from "react";
import { AuthContext } from "./authContext.js";
import { getCurrentUser } from "../services/authService.js";
import {
  validateAuthenticatedUser,
} from "../services/authValidation.js";

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function restoreSession() {
      try {
        const response = await getCurrentUser(
          controller.signal
        );

        const restoredUser =
          validateAuthenticatedUser(response?.user);

        if (!controller.signal.aborted) {
          setUser(restoredUser);
        }
      } catch {
        if (!controller.signal.aborted) {
          setUser(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setAuthLoading(false);
        }
      }
    }

    restoreSession();

    return () => controller.abort();
  }, []);

  const isAuthenticated = Boolean(user);

  function setAuthenticatedUser(userData) {
    setUser(validateAuthenticatedUser(userData));
  }

  function clearAuthenticatedUser() {
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        isAuthenticated,
        setAuthenticatedUser,
        clearAuthenticatedUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

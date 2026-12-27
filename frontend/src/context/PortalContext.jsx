import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth.js";
import { PortalContext } from "./portalContext.js";
import { request } from "../services/authService.js";
import { ROLES, hasPermission } from "../services/permissions.js";

export function PortalProvider({ children }) {
  const { user, clearAuthenticatedUser } = useAuth();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [adminStudentId, setSelectedStudentId] = useState("");
  const [adminFacultyId, setSelectedFacultyId] = useState("");
  const latestRequest = useRef(0);
  const lifecycle = useRef(null);
  const requestPending = useRef(false);
  const role = user?.role ?? null;

  const admin = role===ROLES.ADMIN;
  const scope = admin ? "?" + new URLSearchParams({workspace:1,student:adminStudentId,faculty:adminFacultyId}) : "";
  const refresh = useCallback(async () => {
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted) return;
    const sequence = ++latestRequest.current;
    requestPending.current = true;
    setRefreshing(true);
    try {
      const response = await request("/portal"+scope, { signal, timeout:admin ? 30000 : 10000 });
      if (signal?.aborted || sequence !== latestRequest.current) return;
      if (response.data?.version !== 2 || !Array.isArray(response.data.students) || !Array.isArray(response.data.sections)) {
        throw new Error("The portal server returned incomplete dashboard data. Try again.");
      }
      setData(response.data);
      setLoadError("");
    } catch (error) {
      if (signal?.aborted || sequence !== latestRequest.current) return;
      if (error.status === 401) {
        clearAuthenticatedUser();
        return;
      }
      setLoadError(error.reference ? `${error.message} Reference: ${error.reference}` : error.message);
    } finally {
      if (!signal.aborted && sequence === latestRequest.current) {
        requestPending.current = false;
        setRefreshing(false);
      }
    }
  }, [clearAuthenticatedUser,scope,admin]);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    lifecycle.current = controller;
    function update() {
      if (document.visibilityState === "visible" && !requestPending.current) void refresh();
    }
    queueMicrotask(() => {
      if (!controller.signal.aborted) void refresh();
    });
    const timer = window.setInterval(update, admin ? 60000 : 5000);
    window.addEventListener("focus", update);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [user, refresh,admin]);

  async function commitChange(endpoint, method, input) {
    const signal = lifecycle.current?.signal;
    try {
      const result = await request(endpoint, { method, body: JSON.stringify(input), signal });
      await refresh();
      return result;
    } catch (error) {
      if (!signal?.aborted && error.status === 401) clearAuthenticatedUser();
      throw error;
    }
  }

  const selectedStudentId = role === ROLES.STUDENT ? user.id
    : data?.students.find(student => student.id === adminStudentId)?.id ?? data?.students[0]?.id ?? "";
  const selectedFacultyId = role === ROLES.FACULTY ? user.id
    : data?.faculty.find(faculty => faculty.id === adminFacultyId)?.id ?? data?.faculty[0]?.id ?? "";

  return (
    <PortalContext.Provider value={{
      data, loadError, refresh, refreshing, role, actor: user, can: permission => hasPermission(role, permission),
      selectedStudentId, selectedFacultyId, selectStudent: setSelectedStudentId,
      selectFaculty: setSelectedFacultyId, commitChange,
    }}>
      {children}
    </PortalContext.Provider>
  );
}

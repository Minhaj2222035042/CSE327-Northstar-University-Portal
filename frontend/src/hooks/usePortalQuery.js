import {useContext, useEffect, useState} from "react";
import {AuthContext} from "../context/authContext";
import {request} from "../services/authService";

const empty = {data:null,error:""};

// A null path disables network reads for components with supplied records.
export function usePortalQuery(path, interval = 30000) {
  const clearSession = useContext(AuthContext)?.clearAuthenticatedUser;
  const [result,setResult] = useState(empty);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const {signal} = controller;
    let busy = false;
    async function refresh() {
      if (busy || signal.aborted || document.hidden) return;
      busy = true;
      try {
        const data = await request(path,{signal});
        if (!signal.aborted) setResult(old =>
          old.path===path && !old.error && JSON.stringify(old.data)===JSON.stringify(data)
            ? old : {path,data,error:""});
      } catch (error) {
        if (signal.aborted) return;
        if (error.status===401) clearSession?.();
        setResult({path,data:null,error:error.message});
      } finally { busy = false; }
    }
    queueMicrotask(refresh);
    const timer = interval && setInterval(refresh,interval);
    document.addEventListener("visibilitychange",refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[path,interval,clearSession]);
  return path && result.path===path ? result : empty;
}

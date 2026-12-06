import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { listCategories } from "../data/categories";
import { isNetworkError } from "../lib/network";

const RETRY_MS = 4000;
const key = (businessId) => `ledgerly:has-categories:${businessId}`;

// Remembers on this device whether the business has any categories ("yes"/"no").
function readKnown(businessId) {
  try {
    return localStorage.getItem(key(businessId));
  } catch {
    return null;
  }
}
function writeKnown(businessId, has) {
  try {
    localStorage.setItem(key(businessId), has ? "yes" : "no");
  } catch {
    /* storage can be blocked; the loader still works */
  }
}

export function useCategories() {
  const { business } = useAuth();
  const businessId = business.id;
  const [state, setState] = useState({
    categories: [],
    loading: true,
    offline: false,
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer;

    async function load() {
      const { data, error } = await listCategories(businessId);
      if (cancelled) return;
      if (error && isNetworkError(error)) {
        // No network: keep trying until it comes back.
        setState((s) => ({ ...s, loading: false, offline: true }));
        timer = setTimeout(load, RETRY_MS);
        return;
      }
      if (!error) writeKnown(businessId, (data ?? []).length > 0);
      setState({ categories: data ?? [], loading: false, offline: false });
    }

    load();
    const onOnline = () => {
      clearTimeout(timer);
      load();
    };
    window.addEventListener("online", onOnline);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("online", onOnline);
    };
  }, [businessId, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // Show a loader (not "No category") while offline, unless we KNOW this business has none.
  const waitingForNetwork = state.offline && readKnown(businessId) !== "no";

  return {
    categories: state.categories,
    loading: state.loading,
    waitingForNetwork,
    reload,
  };
}

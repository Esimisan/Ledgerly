// True when an error (or the browser itself) says the network is the problem.
export function isNetworkError(err) {
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return true;
  const msg = err?.message || "";
  return /failed to fetch|networkerror|load failed|network request failed/i.test(
    msg,
  );
}

export function subscribeMediaQuery(
  query: MediaQueryList,
  callback: () => void
): () => void {
  if (
    typeof query.addEventListener === "function" &&
    typeof query.removeEventListener === "function"
  ) {
    query.addEventListener("change", callback);

    return () => {
      query.removeEventListener("change", callback);
    };
  }

  if (
    typeof query.addListener === "function" &&
    typeof query.removeListener === "function"
  ) {
    query.addListener(callback);

    return () => {
      query.removeListener(callback);
    };
  }

  return () => {};
}
export function createTimeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }

  const controller = new AbortController();

  window.setTimeout(() => {
    controller.abort();
  }, ms);

  return controller.signal;
}
/** Guarded Service Worker registration for offline-first production builds. */
export async function registerServiceWorker(
  enabled = import.meta.env.PROD,
): Promise<ServiceWorkerRegistration | null> {
  if (
    !enabled ||
    typeof navigator === "undefined" ||
    !("serviceWorker" in navigator)
  ) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  } catch {
    /* Offline caching is progressive enhancement when restricted by browser policy. */
    return null;
  }
}

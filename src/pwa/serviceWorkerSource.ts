/**
 * Deterministic Service Worker source generator for offline-first Vite builds.
 * Pure module (no Node or DOM globals) so both Vite and Vitest can import it.
 */

const CORE_PRECACHE_PATHS = [
  "/",
  "/index.html",
  "/favicon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/manifest.webmanifest",
];

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function normalizePrecachePaths(paths: readonly string[]): string[] {
  const unique = new Set<string>(CORE_PRECACHE_PATHS);
  for (const raw of paths) {
    const trimmed = raw.trim().replace(/^\/+/, "");
    if (!trimmed || trimmed === "sw.js" || trimmed.endsWith(".map")) continue;
    unique.add(`/${trimmed}`);
  }
  return [...unique].sort();
}

export function computeCacheName(precachePaths: readonly string[]): string {
  const normalized = normalizePrecachePaths(precachePaths);
  return `aika-viestin-${fnv1aHex(normalized.join("\n"))}`;
}

export function buildServiceWorkerSource(
  bundleFiles: readonly string[],
): string {
  const precacheUrls = normalizePrecachePaths(bundleFiles);
  const cacheName = computeCacheName(precacheUrls);

  return `// Auto-generated at build time by vite.config.ts for offline-first Aika Viestin.
const CACHE_NAME = ${JSON.stringify(cacheName)};
const CACHE_PREFIX = "aika-viestin-";
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first so online releases arrive promptly,
  // falling back to precached index.html when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches
              .open(CACHE_NAME)
              .then((cache) => cache.put("/index.html", copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match("/index.html");
          return cached ?? Response.error();
        }),
    );
    return;
  }

  // Content-hashed immutable assets: cache-first.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              void caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Static root resources (icons, manifest): stale-while-revalidate.
  event.respondWith(
    caches.match(request).then((cached) => {
      const refresh = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached ?? Response.error());
      return cached ?? refresh;
    }),
  );
});
`;
}

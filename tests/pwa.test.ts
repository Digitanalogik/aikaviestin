import { afterEach, describe, expect, it, vi } from "vitest";
import { registerServiceWorker } from "../src/adapters/pwa";
import {
  buildServiceWorkerSource,
  computeCacheName,
  normalizePrecachePaths,
} from "../src/pwa/serviceWorkerSource";

describe("PWA service worker source generation", () => {
  it("normalizes precache paths, includes core PWA assets, and excludes sw.js and sourcemaps", () => {
    const paths = normalizePrecachePaths([
      "assets/index-abc123.js",
      "/assets/index-def456.css",
      "sw.js",
      "assets/index-abc123.js.map",
      "index.html",
    ]);

    expect(paths).toContain("/");
    expect(paths).toContain("/index.html");
    expect(paths).toContain("/favicon.svg");
    expect(paths).toContain("/icon-192.png");
    expect(paths).toContain("/icon-512.png");
    expect(paths).toContain("/manifest.webmanifest");
    expect(paths).toContain("/assets/index-abc123.js");
    expect(paths).toContain("/assets/index-def456.css");
    expect(paths).not.toContain("/sw.js");
    expect(paths.some((p) => p.endsWith(".map"))).toBe(false);
  });

  it("changes cache name deterministically when emitted bundle hashes change", () => {
    const cacheA1 = computeCacheName(["assets/index-111111.js"]);
    const cacheA2 = computeCacheName(["assets/index-111111.js"]);
    const cacheB = computeCacheName(["assets/index-222222.js"]);

    expect(cacheA1).toBe(cacheA2);
    expect(cacheA1).toMatch(/^aika-viestin-[0-9a-f]{8}$/);
    expect(cacheA1).not.toBe(cacheB);
  });

  it("emits syntactically valid service worker code with precache list and cache name", () => {
    const source = buildServiceWorkerSource([
      "assets/index-abc123.js",
      "assets/index-def456.css",
    ]);

    expect(source).toContain('"/assets/index-abc123.js"');
    expect(source).toContain('"/manifest.webmanifest"');
    expect(source).toContain("self.skipWaiting()");
    expect(source).toContain("self.clients.claim()");
    expect(() => new Function(source)).not.toThrow();
  });
});

describe("registerServiceWorker browser adapter", () => {
  const originalServiceWorker = Object.getOwnPropertyDescriptor(
    navigator,
    "serviceWorker",
  );

  afterEach(() => {
    if (originalServiceWorker) {
      Object.defineProperty(navigator, "serviceWorker", originalServiceWorker);
    } else {
      Reflect.deleteProperty(navigator, "serviceWorker");
    }
    vi.restoreAllMocks();
  });

  it("skips registration when disabled", async () => {
    const register = vi.fn();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register },
    });

    const result = await registerServiceWorker(false);
    expect(result).toBeNull();
    expect(register).not.toHaveBeenCalled();
  });

  it("registers /sw.js with root scope when enabled and supported", async () => {
    const fakeReg = { scope: "/" } as ServiceWorkerRegistration;
    const register = vi.fn().mockResolvedValue(fakeReg);
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register },
    });

    const result = await registerServiceWorker(true);
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/" });
    expect(result).toBe(fakeReg);
  });

  it("fails silently when serviceWorker is unsupported or registration rejects", async () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    await expect(registerServiceWorker(true)).resolves.toBeNull();

    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        register: vi
          .fn()
          .mockRejectedValue(new Error("Blocked in private tab")),
      },
    });
    await expect(registerServiceWorker(true)).resolves.toBeNull();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isFullscreen,
  isFullscreenSupported,
  toggleFullscreen,
} from "../src/adapters/fullscreen";

const originalRequestFullscreen = Object.getOwnPropertyDescriptor(
  document.documentElement,
  "requestFullscreen",
);
const originalExitFullscreen = Object.getOwnPropertyDescriptor(
  document,
  "exitFullscreen",
);
const originalFullscreenEnabled = Object.getOwnPropertyDescriptor(
  document,
  "fullscreenEnabled",
);
const originalFullscreenElement = Object.getOwnPropertyDescriptor(
  document,
  "fullscreenElement",
);

function restoreProperty(
  target: object,
  key: string,
  descriptor: PropertyDescriptor | undefined,
) {
  if (descriptor) {
    Object.defineProperty(target, key, descriptor);
  } else {
    delete (target as Record<string, unknown>)[key];
  }
}

afterEach(() => {
  restoreProperty(
    document.documentElement,
    "requestFullscreen",
    originalRequestFullscreen,
  );
  restoreProperty(document, "exitFullscreen", originalExitFullscreen);
  restoreProperty(document, "fullscreenEnabled", originalFullscreenEnabled);
  restoreProperty(document, "fullscreenElement", originalFullscreenElement);
  vi.restoreAllMocks();
});

describe("fullscreen adapter error safety", () => {
  it("reports unsupported when requestFullscreen is missing or fullscreenEnabled is false", async () => {
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: null,
    });

    expect(isFullscreen()).toBe(false);
    expect(isFullscreenSupported()).toBe(false);
    expect(await toggleFullscreen()).toBe("unsupported");

    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: false,
    });

    expect(isFullscreenSupported()).toBe(false);
    expect(await toggleFullscreen()).toBe("unsupported");
  });

  it("handles asynchronous Promise rejections and synchronous throws without unhandled rejections", async () => {
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: null,
    });
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: vi.fn().mockRejectedValue(new TypeError("Fullscreen denied")),
    });

    expect(isFullscreenSupported()).toBe(true);
    expect(await toggleFullscreen()).toBe("denied");

    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: vi.fn(() => {
        throw new Error("Sync fullscreen error");
      }),
    });
    expect(await toggleFullscreen()).toBe("denied");

    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: document.documentElement,
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: vi.fn().mockRejectedValue(new Error("Exit rejected")),
    });
    expect(await toggleFullscreen()).toBe("denied");
  });

  it("returns entered and exited when browser fullscreen promises resolve", async () => {
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: null,
    });
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });

    expect(await toggleFullscreen()).toBe("entered");

    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: document.documentElement,
    });
    expect(await toggleFullscreen()).toBe("exited");
  });
});

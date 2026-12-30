import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import * as audioAdapter from "../src/adapters/audio";
import App from "../src/App";
import { STORE_KEY } from "../src/domain/storage";
import { parseLocalTimestamp } from "../src/domain/timer";
import { MODES } from "../src/modes";

const originalRequestFullscreen = Object.getOwnPropertyDescriptor(
  document.documentElement,
  "requestFullscreen",
);
const originalFullscreenEnabled = Object.getOwnPropertyDescriptor(
  document,
  "fullscreenEnabled",
);
const originalFullscreenElement = Object.getOwnPropertyDescriptor(
  document,
  "fullscreenElement",
);

function restoreDescriptor(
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

beforeEach(() => {
  cleanup();
  localStorage.clear();
});

afterEach(() => {
  restoreDescriptor(
    document.documentElement,
    "requestFullscreen",
    originalRequestFullscreen,
  );
  restoreDescriptor(document, "fullscreenEnabled", originalFullscreenEnabled);
  restoreDescriptor(document, "fullscreenElement", originalFullscreenElement);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Aika Viestin user interactions", () => {
  it("can switch modes, exposes descriptions, and shows their configuration", () => {
    render(<App />);
    const countdownNav = screen.getByRole("button", { name: "Countdown" });
    expect(countdownNav.getAttribute("title")).toBe(
      MODES.countdown.description,
    );
    fireEvent.click(countdownNav);
    const minutesInput = screen.getByLabelText("Minutes");
    expect(minutesInput).toBeTruthy();
    expect(minutesInput.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByLabelText("Seconds")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pomodoro" }));
    expect(screen.getByLabelText("Focus rounds")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Intervals" }));
    expect(screen.getByLabelText("Prepare")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    expect(screen.getByLabelText("Event name")).toBeTruthy();
    expect(screen.getByLabelText("Target date & time")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Time" }));
    expect(screen.getByLabelText("Wall clock screensaver")).toBeTruthy();
  });

  it("supports Time wall-clock semantics, 24h isoDateTime, contextual hints, and fullscreen focus management", () => {
    const fixedNow = new Date(2026, 11, 30, 16, 36, 50, 0).getTime();
    vi.spyOn(Date, "now").mockReturnValue(fixedNow);
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });

    const { container } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Time" }));

    // Native <time> element without misleading timer role
    expect(screen.queryByRole("timer")).toBeNull();
    const timeEl = container.querySelector("time")!;
    expect(timeEl.hasAttribute("aria-label")).toBe(false);
    expect(timeEl.textContent).toBe("16:36:50");
    expect(timeEl.getAttribute("datetime")).toBe("2026-12-30T16:36:50");
    expect(screen.getByText("Wednesday, 30 December 2026")).toBeTruthy();
    expect(screen.getByText("Week 53")).toBeTruthy();
    expect(screen.getByRole("img", { name: /Current minute/i })).toBeTruthy();

    // Sidebar shows contextual clock controls instead of Space/R/L timer shortcuts
    expect(screen.getByText("Clock controls")).toBeTruthy();
    expect(screen.queryByText(/Start \/ pause/i)).toBeNull();

    // Stable "24-hour" toggle label switches to 12H display while keeping 24h datetime attribute
    const formatToggle = screen.getByRole("button", { name: "24-hour" });
    expect(formatToggle.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(formatToggle);
    expect(formatToggle.getAttribute("aria-pressed")).toBe("false");
    expect(timeEl.textContent?.replace(/\s+/g, " ").trim()).toBe("04:36:50 PM");
    expect(timeEl.getAttribute("datetime")).toBe("2026-12-30T16:36:50");

    fireEvent.click(screen.getByRole("button", { name: "Seconds" }));
    expect(timeEl.textContent?.replace(/\s+/g, " ").trim()).toBe("04:36 PM");
    expect(timeEl.getAttribute("datetime")).toBe("2026-12-30T16:36");

    fireEvent.click(screen.getByRole("button", { name: "Date" }));
    expect(screen.queryByText("Wednesday, 30 December 2026")).toBeNull();

    // Enter borderless screensaver: preserves <main> landmark and focuses Exit screensaver
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: document.documentElement,
    });
    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    expect(screen.getByRole("main")).toBeTruthy();
    const exitBtn = screen.getByRole("button", { name: "Exit screensaver" });
    expect(document.activeElement).toBe(exitBtn);
    expect(
      screen.queryByRole("navigation", { name: "Timer modes" }),
    ).toBeNull();

    // Exit fullscreen restores full workspace navigation and returns focus to Screensaver button
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: null,
    });
    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    expect(
      screen.getByRole("navigation", { name: "Timer modes" }),
    ).toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Screensaver" }),
    );
  });

  it("handles cross-tab preference edits without data loss and preserves active timers", () => {
    const tabA = render(<App />);
    const tabB = render(<App />);

    // Tab A switches to Time
    fireEvent.click(
      within(tabA.container).getByRole("button", { name: "Time" }),
    );

    // Tab B switches to Timestamp, updates event/target, and saves a custom preset
    fireEvent.click(
      within(tabB.container).getByRole("button", { name: "Timestamp" }),
    );
    fireEvent.change(within(tabB.container).getByLabelText("Event name"), {
      target: { value: "Tab B Event" },
    });
    fireEvent.change(
      within(tabB.container).getByLabelText("Target date & time"),
      { target: { value: "2031-12-06T00:00" } },
    );
    fireEvent.click(
      within(tabB.container).getByRole("button", {
        name: "Save custom preset",
      }),
    );
    fireEvent.change(
      within(tabB.container).getByRole("textbox", { name: "Preset name" }),
      { target: { value: "SecondTab" } },
    );
    fireEvent.click(
      within(tabB.container).getByRole("button", { name: "Save" }),
    );

    // Tab A toggles Date without firing storage event first; must preserve Tab B's data
    fireEvent.click(
      within(tabA.container).getByRole("button", { name: "Date" }),
    );

    const stored = JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}");
    expect(stored.settings.clock.showDate).toBe(false);
    expect(stored.settings.timestamp.label).toBe("Tab B Event");
    expect(stored.settings.timestamp.targetIso).toBe("2031-12-06T00:00");
    expect(stored.customPresets.map((p: { name: string }) => p.name)).toContain(
      "SecondTab",
    );

    // Active running Countdown in Tab A is not reset by an external storage event
    fireEvent.click(
      within(tabA.container).getByRole("button", { name: "Countdown" }),
    );
    fireEvent.click(
      within(tabA.container).getByRole("button", { name: "Start timer" }),
    );
    expect(
      within(tabA.container).getByRole("button", { name: "Pause" }),
    ).toBeTruthy();

    const modifiedExternal = {
      ...stored,
      settings: {
        ...stored.settings,
        countdown: { minutes: 20, seconds: 0 },
      },
    };
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STORE_KEY,
          newValue: JSON.stringify(modifiedExternal),
        }),
      );
    });
    expect(
      within(tabA.container).getByRole("button", { name: "Pause" }),
    ).toBeTruthy();

    // After reset, the external duration settings take effect (no stale frozen config)
    fireEvent.click(
      within(tabA.container).getByRole("button", { name: "Reset" }),
    );
    expect(
      (within(tabA.container).getByLabelText("Minutes") as HTMLInputElement)
        .value,
    ).toBe("20");
  });

  it("keeps preference updaters pure under React Strict Mode (no duplicate presets, working sound toggle)", () => {
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save custom preset" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Preset name" }), {
      target: { value: "Strict preset" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getAllByText("Strict preset")).toHaveLength(1);
    const stored = JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}");
    expect(stored.customPresets).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Mute alerts" }));
    expect(screen.getByRole("button", { name: "Enable alerts" })).toBeTruthy();
    expect(
      JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}").soundEnabled,
    ).toBe(false);
  });

  it("closes the mobile drawer and clears inert when resized to the desktop layout", () => {
    const listeners = new Set<() => void>();
    const query = {
      matches: true,
      media: "(max-width: 850px)",
      addEventListener: (_: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
    };
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn(() => query),
    });
    try {
      render(<App />);
      const menuBtn = screen.getByRole("button", {
        name: "Toggle navigation",
      });
      fireEvent.click(menuBtn);
      expect(screen.getByRole("main").hasAttribute("inert")).toBe(true);

      act(() => {
        query.matches = false;
        listeners.forEach((cb) => cb());
      });
      expect(menuBtn.getAttribute("aria-expanded")).toBe("false");
      expect(screen.getByRole("main").hasAttribute("inert")).toBe(false);
    } finally {
      delete (window as { matchMedia?: unknown }).matchMedia;
    }
  });

  it("shows fullscreen feedback in every mode and clears it on fullscreen change", async () => {
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: undefined,
    });
    render(<App />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Toggle fullscreen" }),
      );
    });
    expect(screen.getByRole("status").textContent).toContain("unavailable");

    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("reports accessible feedback when fullscreen request is denied", async () => {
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
      value: vi.fn().mockRejectedValue(new TypeError("Denied by policy")),
    });

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Time" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Screensaver" }));
    });

    expect(screen.getByRole("status").textContent).toContain("blocked");
  });

  it("supports live Timestamp mode with quick holiday targets and countdown breakdown", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    expect(screen.getByText("Countdown breakdown")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next Christmas" }));
    const labelInput = screen.getByLabelText("Event name") as HTMLInputElement;
    const targetInput = screen.getByLabelText(
      "Target date & time",
    ) as HTMLInputElement;
    expect(labelInput.value).toMatch(/^Christmas \d{4}$/);
    expect(targetInput.value).toMatch(/^\d{4}-12-25T00:00$/);

    fireEvent.click(screen.getByRole("button", { name: "Next New Year" }));
    expect(labelInput.value).toMatch(/^New Year \d{4}$/);
    expect(targetInput.value).toMatch(/^\d{4}-01-01T00:00$/);
  });

  it("preserves last valid persisted timestamp and blocks saving presets on invalid draft", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    fireEvent.click(screen.getByRole("button", { name: "Next Christmas" }));

    const targetInput = screen.getByLabelText(
      "Target date & time",
    ) as HTMLInputElement;
    const validChristmasIso = targetInput.value;
    expect(validChristmasIso).toMatch(/^\d{4}-12-25T00:00$/);

    // Clearing the input shows an alert, preserves localStorage, and blocks saving a corrupt preset
    fireEvent.change(targetInput, { target: { value: "" } });
    expect(screen.getByRole("alert").textContent).toContain("valid target");

    const stored = JSON.parse(localStorage.getItem("timer-lab:v1") ?? "{}");
    expect(stored.settings.timestamp.targetIso).toBe(validChristmasIso);

    fireEvent.click(screen.getByRole("button", { name: "Save custom preset" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Preset name" }), {
      target: { value: "Broken Christmas" },
    });
    const saveBtn = screen.getByRole("button", {
      name: "Save",
    }) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
  });

  it("chimes exactly once on live timestamp expiry and stays silent on inactive expiry or past edits", () => {
    const targetIso = "2027-01-01T00:00";
    const targetMs = parseLocalTimestamp(targetIso)!;
    let now = targetMs - 2000;
    vi.useFakeTimers();
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const signalSpy = vi
      .spyOn(audioAdapter, "playPhaseSignal")
      .mockImplementation(() => {});

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    // Switch away to Stopwatch and let the target expire while inactive
    fireEvent.click(screen.getByRole("button", { name: "Stopwatch" }));
    now = targetMs + 5000;
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    expect(signalSpy).not.toHaveBeenCalled();

    // Replacing an expired target with another past target stays silent
    const targetInput = screen.getByLabelText("Target date & time");
    fireEvent.change(targetInput, { target: { value: "2025-01-01T00:00" } });
    expect(signalSpy).not.toHaveBeenCalled();

    // Genuine live expiry chimes exactly once
    now = targetMs - 1000;
    fireEvent.change(targetInput, { target: { value: targetIso } });
    expect(signalSpy).not.toHaveBeenCalled();

    act(() => {
      now = targetMs;
      vi.advanceTimersByTime(250);
    });
    expect(signalSpy).toHaveBeenCalledTimes(1);
    expect(signalSpy).toHaveBeenCalledWith(true);
  });

  it("disables countdown start and blocks Space when duration is zero", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Countdown" }));
    fireEvent.change(screen.getByLabelText("Minutes"), {
      target: { value: "0" },
    });
    expect(screen.getByRole("alert").textContent).toContain(
      "at least 1 second",
    );
    const startBtn = screen.getByRole("button", {
      name: "Start timer",
    }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(true);

    fireEvent.keyDown(document.body, { code: "Space", key: " " });
    expect(screen.queryByText("SESSION COMPLETE")).toBeNull();

    fireEvent.change(screen.getByLabelText("Seconds"), {
      target: { value: "10" },
    });
    expect(startBtn.disabled).toBe(false);
  });

  it("can save, use, and delete a custom preset", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Save custom preset" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Preset name" }), {
      target: { value: "My stopwatch" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("My stopwatch")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Delete preset My stopwatch" }),
    );
    expect(screen.queryByText("My stopwatch")).toBeNull();
  });

  it("locks presets while running/paused while keeping mode switching and mode-scoped presets", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Pomodoro" }));
    const focusInput = screen.getByLabelText("Focus") as HTMLInputElement;
    fireEvent.focus(focusInput);
    fireEvent.change(focusInput, { target: { value: "50" } });
    fireEvent.blur(focusInput);
    expect(focusInput.value).toBe("50");

    fireEvent.click(screen.getByRole("button", { name: /Quick 5m/i }));
    fireEvent.click(screen.getByRole("button", { name: "Pomodoro" }));
    expect((screen.getByLabelText("Focus") as HTMLInputElement).value).toBe(
      "50",
    );

    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    const quickFiveBtn = screen.getByRole("button", {
      name: /Quick 5m/i,
    }) as HTMLButtonElement;
    expect(quickFiveBtn.disabled).toBe(true);

    // Option B: sidebar mode switching remains available while running
    const stopwatchNav = screen.getByRole("button", {
      name: "Stopwatch",
    }) as HTMLButtonElement;
    expect(stopwatchNav.disabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(quickFiveBtn.disabled).toBe(false);
  });

  it("allows R and L keyboard shortcuts when a button has focus and closes mobile nav on Escape", () => {
    render(<App />);
    const startBtn = screen.getByRole("button", { name: "Start timer" });
    startBtn.focus();
    fireEvent.click(startBtn);

    const pauseBtn = screen.getByRole("button", { name: "Pause" });
    pauseBtn.focus();
    fireEvent.keyDown(pauseBtn, { key: "l" });
    expect(screen.getByText("#01")).toBeTruthy();

    fireEvent.keyDown(pauseBtn, { key: "r" });
    expect(screen.getByRole("button", { name: "Start timer" })).toBeTruthy();
    expect(screen.queryByText("#01")).toBeNull();

    const menuBtn = screen.getByRole("button", { name: "Toggle navigation" });
    const mainEl = screen.getByRole("main");
    expect(menuBtn.getAttribute("aria-expanded")).toBe("false");
    expect(menuBtn.getAttribute("aria-controls")).toBe("sidebar-nav");
    expect(mainEl.hasAttribute("inert")).toBe(false);
    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute("aria-expanded")).toBe("true");
    expect(mainEl.hasAttribute("inert")).toBe(true);
    expect(
      document.getElementById("sidebar-nav")?.contains(document.activeElement),
    ).toBe(true);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(menuBtn.getAttribute("aria-expanded")).toBe("false");
    expect(mainEl.hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(menuBtn);
  });
});

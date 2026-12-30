import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyPresetSettings,
  BUILT_IN_PRESETS,
  loadPreferences,
  normalizeSettings,
  savePreferences,
  type Preset,
} from "../src/domain/storage";
import { DEFAULT_SETTINGS } from "../src/domain/timer";

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("persisted settings normalization", () => {
  it("repairs malformed and out-of-range values", () => {
    const config = normalizeSettings({
      countdown: { minutes: -10, seconds: 12 },
      intervals: { rounds: 5000, workSeconds: 15 },
    });
    expect(config.countdown.minutes).toBe(5);
    expect(config.countdown.seconds).toBe(12);
    expect(config.intervals.rounds).toBe(8);
    expect(config.intervals.workSeconds).toBe(15);
    expect(config.pomodoro.rounds).toBe(4);
  });
});

describe("mode-scoped preset application (F-03)", () => {
  it("updates only the preset mode settings without clobbering other modes", () => {
    const current = structuredClone(DEFAULT_SETTINGS);
    current.pomodoro.focusMinutes = 50;
    current.intervals.workSeconds = 90;

    const quickFive = BUILT_IN_PRESETS.find((p) => p.id === "quick-five")!;
    const afterCountdown = applyPresetSettings(current, quickFive);

    expect(afterCountdown.countdown).toEqual(quickFive.settings.countdown);
    expect(afterCountdown.pomodoro.focusMinutes).toBe(50);
    expect(afterCountdown.intervals.workSeconds).toBe(90);
    expect(afterCountdown).not.toBe(current);
    expect(afterCountdown.pomodoro).not.toBe(current.pomodoro);
  });

  it("leaves all mode settings intact when applying a stopwatch preset", () => {
    const current = structuredClone(DEFAULT_SETTINGS);
    current.countdown.minutes = 12;
    current.pomodoro.rounds = 6;

    const stopwatchPreset: Preset = {
      id: "sw-1",
      name: "Track laps",
      mode: "stopwatch",
      settings: structuredClone(DEFAULT_SETTINGS),
    };

    const next = applyPresetSettings(current, stopwatchPreset);
    expect(next).toEqual(current);
    expect(next).not.toBe(current);
  });
});

describe("localStorage persistence resilience", () => {
  it("falls back safely on corrupt JSON and storage exceptions", () => {
    localStorage.setItem("timer-lab:v1", "{not-valid-json");
    const fallback = loadPreferences();
    expect(fallback.settings).toEqual(DEFAULT_SETTINGS);
    expect(fallback.soundEnabled).toBe(true);
    expect(fallback.customPresets).toEqual([]);

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    expect(loadPreferences().settings).toEqual(DEFAULT_SETTINGS);

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Quota exceeded");
    });
    expect(() => savePreferences(fallback)).not.toThrow();
  });

  it("enforces 30-preset cap, 40-char name cap, and builtIn: false on load", () => {
    const manyPresets = Array.from({ length: 35 }, (_, i) => ({
      id: `p-${i}`,
      name: `Preset ${i}`,
      mode: "countdown",
      settings: structuredClone(DEFAULT_SETTINGS),
      builtIn: true,
    }));
    manyPresets.unshift({
      id: "too-long",
      name: "x".repeat(41),
      mode: "countdown",
      settings: structuredClone(DEFAULT_SETTINGS),
      builtIn: false,
    });

    localStorage.setItem(
      "timer-lab:v1",
      JSON.stringify({
        settings: DEFAULT_SETTINGS,
        soundEnabled: false,
        customPresets: manyPresets,
      }),
    );

    const loaded = loadPreferences();
    expect(loaded.soundEnabled).toBe(false);
    expect(loaded.customPresets).toHaveLength(30);
    expect(loaded.customPresets.every((p) => p.builtIn === false)).toBe(true);
    expect(loaded.customPresets.some((p) => p.id === "too-long")).toBe(false);
  });
});

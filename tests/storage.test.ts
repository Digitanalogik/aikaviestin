import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyPresetSettings,
  BUILT_IN_PRESETS,
  getBuiltInPresets,
  loadPreferences,
  normalizeSettings,
  savePreferences,
  STORE_KEY,
  subscribePreferences,
  updateStoredPreferences,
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
    expect(config.timestamp).toEqual(DEFAULT_SETTINGS.timestamp);
    expect(config.clock).toEqual(DEFAULT_SETTINGS.clock);
  });

  it("normalizes clock preferences and excludes unreachable clock custom presets", () => {
    const repaired = normalizeSettings({
      clock: { use24Hour: "yes", showSeconds: false, showDate: 123 },
    });
    expect(repaired.clock).toEqual({
      use24Hour: true,
      showSeconds: false,
      showDate: true,
    });

    localStorage.setItem(
      STORE_KEY,
      JSON.stringify({
        settings: DEFAULT_SETTINGS,
        soundEnabled: true,
        customPresets: [
          {
            id: "unreachable-clock",
            name: "Clock preset",
            mode: "clock",
            settings: structuredClone(DEFAULT_SETTINGS),
          },
        ],
      }),
    );
    expect(loadPreferences().customPresets).toHaveLength(0);
  });

  it("merges cross-tab mutations onto latest stored preferences and syncs via storage events", () => {
    const tabASnapshot = loadPreferences();

    // Tab B saves a Timestamp target and custom preset
    const tabBState = {
      settings: {
        ...structuredClone(DEFAULT_SETTINGS),
        timestamp: {
          targetIso: "2031-12-06T00:00",
          label: "Independence Day",
        },
      },
      soundEnabled: false,
      customPresets: [
        {
          id: "tab-b-preset",
          name: "SecondTab",
          mode: "timestamp" as const,
          settings: structuredClone(DEFAULT_SETTINGS),
        },
      ],
    };
    savePreferences(tabBState);

    // Tab A toggles Date from its stale snapshot without clobbering Tab B's data
    const merged = updateStoredPreferences(tabASnapshot, (latest) => ({
      ...latest,
      settings: {
        ...latest.settings,
        clock: { ...latest.settings.clock, showDate: false },
      },
    })).preferences;
    expect(merged.settings.clock.showDate).toBe(false);
    expect(merged.settings.timestamp.label).toBe("Independence Day");
    expect(merged.customPresets.map((p) => p.name)).toEqual(["SecondTab"]);
    expect(merged.soundEnabled).toBe(false);

    const listener = vi.fn();
    const unsubscribe = subscribePreferences(listener);
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "unrelated-key",
        newValue: "{}",
      }),
    );
    expect(listener).not.toHaveBeenCalled();

    window.dispatchEvent(
      new StorageEvent("storage", {
        key: STORE_KEY,
        newValue: JSON.stringify(merged),
      }),
    );
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].settings.clock.showDate).toBe(false);
    unsubscribe();
  });

  it("keeps unsaved in-memory edits when storage writes fail instead of reverting to stale storage", () => {
    const initialRaw = JSON.stringify({
      settings: DEFAULT_SETTINGS,
      soundEnabled: true,
      customPresets: [],
    });
    localStorage.setItem(STORE_KEY, initialRaw);
    const start = loadPreferences();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Quota exceeded");
    });

    const first = updateStoredPreferences(
      start,
      (latest) => ({
        ...latest,
        settings: {
          ...latest.settings,
          countdown: { ...latest.settings.countdown, minutes: 12 },
        },
      }),
      initialRaw,
    );
    expect(first.raw).toBe(initialRaw);

    const second = updateStoredPreferences(
      first.preferences,
      (latest) => ({
        ...latest,
        settings: {
          ...latest.settings,
          countdown: { ...latest.settings.countdown, seconds: 30 },
        },
      }),
      first.raw,
    );
    expect(second.preferences.settings.countdown).toEqual({
      minutes: 12,
      seconds: 30,
    });
  });

  it("repairs invalid timestamp targets and applies timestamp presets without clobbering other modes", () => {
    const repaired = normalizeSettings({
      timestamp: { targetIso: "2027-02-30T00:00", label: "x".repeat(60) },
    });
    expect(repaired.timestamp.targetIso).toBe(
      DEFAULT_SETTINGS.timestamp.targetIso,
    );
    expect(repaired.timestamp.label).toHaveLength(40);

    const current = structuredClone(DEFAULT_SETTINGS);
    current.pomodoro.focusMinutes = 50;
    const xmasPreset: Preset = {
      id: "xmas-2027",
      name: "Christmas 2027",
      mode: "timestamp",
      settings: {
        ...structuredClone(DEFAULT_SETTINGS),
        timestamp: {
          targetIso: "2027-12-25T00:00",
          label: "Christmas 2027",
        },
      },
    };
    const next = applyPresetSettings(current, xmasPreset);
    expect(next.timestamp.targetIso).toBe("2027-12-25T00:00");
    expect(next.timestamp.label).toBe("Christmas 2027");
    expect(next.pomodoro.focusMinutes).toBe(50);

    const withOffset = normalizeSettings({
      timestamp: {
        targetIso: "2027-10-31T03:30:00+02:00",
        label: "DST target",
      },
    });
    expect(withOffset.timestamp.targetIso).toBe("2027-10-31T03:30:00+02:00");

    const builtIns2026 = getBuiltInPresets(
      new Date(2026, 11, 30, 12, 0, 0).getTime(),
    );
    const builtIns2027 = getBuiltInPresets(
      new Date(2027, 0, 2, 12, 0, 0).getTime(),
    );
    expect(
      builtIns2026.find((p) => p.id === "next-new-year")?.settings.timestamp,
    ).toEqual({ targetIso: "2027-01-01T00:00", label: "New Year 2027" });
    expect(
      builtIns2027.find((p) => p.id === "next-new-year")?.settings.timestamp,
    ).toEqual({ targetIso: "2028-01-01T00:00", label: "New Year 2028" });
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

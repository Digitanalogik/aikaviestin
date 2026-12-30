import { DEFAULT_SETTINGS, type TimerMode, type TimerSettings } from "./timer";

export interface Preset {
  id: string;
  name: string;
  mode: TimerMode;
  settings: TimerSettings;
  builtIn?: boolean;
}

const STORE_KEY = "timer-lab:v1";
export interface PersistedPreferences {
  settings: TimerSettings;
  soundEnabled: boolean;
  customPresets: Preset[];
}

const initial = (): PersistedPreferences => ({
  settings: structuredClone(DEFAULT_SETTINGS),
  soundEnabled: true,
  customPresets: [],
});

const finiteInteger = (
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max
    ? value
    : fallback;

export function normalizeSettings(input: unknown): TimerSettings {
  const v =
    input && typeof input === "object"
      ? (input as Record<string, unknown>)
      : {};
  const cd = (
    v.countdown && typeof v.countdown === "object" ? v.countdown : {}
  ) as Record<string, unknown>;
  const po = (
    v.pomodoro && typeof v.pomodoro === "object" ? v.pomodoro : {}
  ) as Record<string, unknown>;
  const iv = (
    v.intervals && typeof v.intervals === "object" ? v.intervals : {}
  ) as Record<string, unknown>;
  return {
    countdown: {
      minutes: finiteInteger(
        cd.minutes,
        DEFAULT_SETTINGS.countdown.minutes,
        0,
        240,
      ),
      seconds: finiteInteger(
        cd.seconds,
        DEFAULT_SETTINGS.countdown.seconds,
        0,
        59,
      ),
    },
    pomodoro: {
      focusMinutes: finiteInteger(
        po.focusMinutes,
        DEFAULT_SETTINGS.pomodoro.focusMinutes,
        1,
        120,
      ),
      shortBreakMinutes: finiteInteger(
        po.shortBreakMinutes,
        DEFAULT_SETTINGS.pomodoro.shortBreakMinutes,
        1,
        60,
      ),
      longBreakMinutes: finiteInteger(
        po.longBreakMinutes,
        DEFAULT_SETTINGS.pomodoro.longBreakMinutes,
        1,
        120,
      ),
      rounds: finiteInteger(po.rounds, DEFAULT_SETTINGS.pomodoro.rounds, 1, 12),
    },
    intervals: {
      prepareSeconds: finiteInteger(
        iv.prepareSeconds,
        DEFAULT_SETTINGS.intervals.prepareSeconds,
        0,
        600,
      ),
      workSeconds: finiteInteger(
        iv.workSeconds,
        DEFAULT_SETTINGS.intervals.workSeconds,
        1,
        3600,
      ),
      restSeconds: finiteInteger(
        iv.restSeconds,
        DEFAULT_SETTINGS.intervals.restSeconds,
        1,
        3600,
      ),
      rounds: finiteInteger(
        iv.rounds,
        DEFAULT_SETTINGS.intervals.rounds,
        1,
        50,
      ),
    },
  };
}

export function loadPreferences(): PersistedPreferences {
  try {
    const serialized = localStorage.getItem(STORE_KEY);
    if (!serialized) return initial();
    const value: unknown = JSON.parse(serialized);
    if (!value || typeof value !== "object") return initial();
    const data = value as Partial<PersistedPreferences>;
    const customPresets: Preset[] = Array.isArray(data.customPresets)
      ? data.customPresets
          .filter(
            (p): p is Preset =>
              !!p &&
              typeof p === "object" &&
              typeof p.id === "string" &&
              typeof p.name === "string" &&
              p.name.length <= 40 &&
              ["stopwatch", "countdown", "pomodoro", "intervals"].includes(
                p.mode,
              ) &&
              !!p.settings &&
              typeof p.settings === "object",
          )
          .slice(0, 30)
          .map((p) => ({
            ...p,
            builtIn: false,
            settings: normalizeSettings(p.settings),
          }))
      : [];
    return {
      settings: normalizeSettings(data.settings),
      soundEnabled:
        typeof data.soundEnabled === "boolean" ? data.soundEnabled : true,
      customPresets,
    };
  } catch {
    return initial();
  }
}

export function savePreferences(preferences: PersistedPreferences): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(preferences));
  } catch {
    /* storage optional */
  }
}

export function applyPresetSettings(
  current: TimerSettings,
  preset: Preset,
): TimerSettings {
  const next = structuredClone(current);
  if (preset.mode === "stopwatch") {
    return next;
  }
  const normalized = normalizeSettings(preset.settings);
  if (preset.mode === "countdown") {
    next.countdown = structuredClone(normalized.countdown);
  } else if (preset.mode === "pomodoro") {
    next.pomodoro = structuredClone(normalized.pomodoro);
  } else {
    next.intervals = structuredClone(normalized.intervals);
  }
  return next;
}

export const BUILT_IN_PRESETS: Preset[] = [
  {
    id: "quick-five",
    name: "Quick 5m",
    mode: "countdown",
    settings: structuredClone(DEFAULT_SETTINGS),
    builtIn: true,
  },
  {
    id: "focus-default",
    name: "Focus 25/5",
    mode: "pomodoro",
    settings: structuredClone(DEFAULT_SETTINGS),
    builtIn: true,
  },
  {
    id: "hiit-default",
    name: "HIIT 40/20",
    mode: "intervals",
    settings: structuredClone(DEFAULT_SETTINGS),
    builtIn: true,
  },
];

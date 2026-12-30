import {
  DEFAULT_SETTINGS,
  nextNewYearTarget,
  parseLocalTimestamp,
  type TimerMode,
  type TimerSettings,
} from "./timer";

export interface Preset {
  id: string;
  name: string;
  mode: TimerMode;
  settings: TimerSettings;
  builtIn?: boolean;
}

export const STORE_KEY = "timer-lab:v1";

const PRESET_MODES: readonly TimerMode[] = [
  "stopwatch",
  "countdown",
  "pomodoro",
  "intervals",
  "timestamp",
];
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
  const cl = (v.clock && typeof v.clock === "object" ? v.clock : {}) as Record<
    string,
    unknown
  >;
  const cd = (
    v.countdown && typeof v.countdown === "object" ? v.countdown : {}
  ) as Record<string, unknown>;
  const po = (
    v.pomodoro && typeof v.pomodoro === "object" ? v.pomodoro : {}
  ) as Record<string, unknown>;
  const iv = (
    v.intervals && typeof v.intervals === "object" ? v.intervals : {}
  ) as Record<string, unknown>;
  const ts = (
    v.timestamp && typeof v.timestamp === "object" ? v.timestamp : {}
  ) as Record<string, unknown>;
  const rawTargetIso =
    typeof ts.targetIso === "string" &&
    parseLocalTimestamp(ts.targetIso) !== null
      ? ts.targetIso.trim()
      : DEFAULT_SETTINGS.timestamp.targetIso;
  const rawLabel =
    typeof ts.label === "string"
      ? ts.label.trim().slice(0, 40)
      : DEFAULT_SETTINGS.timestamp.label;
  return {
    clock: {
      use24Hour:
        typeof cl.use24Hour === "boolean"
          ? cl.use24Hour
          : DEFAULT_SETTINGS.clock.use24Hour,
      showSeconds:
        typeof cl.showSeconds === "boolean"
          ? cl.showSeconds
          : DEFAULT_SETTINGS.clock.showSeconds,
      showDate:
        typeof cl.showDate === "boolean"
          ? cl.showDate
          : DEFAULT_SETTINGS.clock.showDate,
    },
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
    timestamp: {
      targetIso: rawTargetIso,
      label: rawLabel,
    },
  };
}

export function parsePreferencesJson(
  serialized: string | null,
): PersistedPreferences {
  if (!serialized) return initial();
  try {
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
              PRESET_MODES.includes(p.mode) &&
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

function readRaw(): string | null {
  try {
    return localStorage.getItem(STORE_KEY);
  } catch {
    return null;
  }
}

/** Serializes and writes preferences; returns the written JSON or `null` on failure. */
function writeRaw(preferences: PersistedPreferences): string | null {
  try {
    const serialized = JSON.stringify(preferences);
    localStorage.setItem(STORE_KEY, serialized);
    return serialized;
  } catch {
    return null;
  }
}

export function loadPreferences(): PersistedPreferences {
  return parsePreferencesJson(readRaw());
}

/** Loads preferences together with the raw payload they were parsed from. */
export function loadPreferencesSnapshot(): {
  preferences: PersistedPreferences;
  raw: string | null;
} {
  const raw = readRaw();
  return { preferences: parsePreferencesJson(raw), raw };
}

export function savePreferences(preferences: PersistedPreferences): boolean {
  return writeRaw(preferences) !== null;
}

export interface PreferenceCommit {
  preferences: PersistedPreferences;
  /** Raw payload now known to be in storage (for the next merge decision). */
  raw: string | null;
}

/**
 * Applies a pure `updater` to the freshest preferences and persists the result.
 *
 * The stored payload is used as the merge base only when it differs from
 * `knownRaw` (the payload this tab last read or wrote), i.e. when another tab
 * changed it. Otherwise the in-memory `current` state is used, so edits that
 * previously failed to persist (quota, privacy mode) are not silently reverted.
 */
export function updateStoredPreferences(
  current: PersistedPreferences,
  updater: (latest: PersistedPreferences) => PersistedPreferences,
  knownRaw: string | null = null,
): PreferenceCommit {
  const storedRaw = readRaw();
  const base =
    storedRaw !== null && storedRaw !== knownRaw
      ? parsePreferencesJson(storedRaw)
      : current;
  const next = updater(base);
  const written = writeRaw(next);
  return { preferences: next, raw: written ?? storedRaw ?? knownRaw };
}

/** Subscribes to cross-tab preference updates on the shared storage key. */
export function subscribePreferences(
  listener: (next: PersistedPreferences, raw: string | null) => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== STORE_KEY) return;
    const raw = event.key === null ? readRaw() : event.newValue;
    listener(parsePreferencesJson(raw), raw);
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export function applyPresetSettings(
  current: TimerSettings,
  preset: Preset,
): TimerSettings {
  const next = structuredClone(current);
  if (preset.mode === "stopwatch" || preset.mode === "clock") {
    return next;
  }
  const normalized = normalizeSettings(preset.settings);
  if (preset.mode === "countdown") {
    next.countdown = structuredClone(normalized.countdown);
  } else if (preset.mode === "pomodoro") {
    next.pomodoro = structuredClone(normalized.pomodoro);
  } else if (preset.mode === "intervals") {
    next.intervals = structuredClone(normalized.intervals);
  } else {
    next.timestamp = structuredClone(normalized.timestamp);
  }
  return next;
}

export function getBuiltInPresets(nowEpochMs: number): Preset[] {
  const nextNewYear = nextNewYearTarget(nowEpochMs);
  const newYearSettings = structuredClone(DEFAULT_SETTINGS);
  newYearSettings.timestamp = nextNewYear;
  return [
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
    {
      id: "next-new-year",
      name: nextNewYear.label,
      mode: "timestamp",
      settings: newYearSettings,
      builtIn: true,
    },
  ];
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
  {
    id: "new-year-2027",
    name: "New Year 2027",
    mode: "timestamp",
    settings: structuredClone(DEFAULT_SETTINGS),
    builtIn: true,
  },
];

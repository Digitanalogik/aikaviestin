import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { playPhaseSignal, unlockAudio } from "./adapters/audio";
import { downloadLapsCsv } from "./adapters/csv";
import {
  isFullscreen,
  isFullscreenSupported,
  subscribeFullscreenChange,
  toggleFullscreen,
} from "./adapters/fullscreen";
import { ClockScreensaver } from "./components/ClockScreensaver";
import { PresetsPanel } from "./components/PresetsPanel";
import { SessionTimeline } from "./components/SessionTimeline";
import { SettingsPanel } from "./components/SettingsPanel";
import { Sidebar } from "./components/Sidebar";
import { TimerDial } from "./components/TimerDial";
import { Topbar } from "./components/Topbar";
import {
  applyPresetSettings,
  loadPreferencesSnapshot,
  subscribePreferences,
  updateStoredPreferences,
  type PersistedPreferences,
  type Preset,
} from "./domain/storage";
import {
  totalDuration,
  type TimerMode,
  type TimerSettings,
} from "./domain/timer";
import { useClock } from "./hooks/useClock";
import { useTimer } from "./hooks/useTimer";
import { useTimestampTimer } from "./hooks/useTimestampTimer";
import { MODES } from "./modes";

type DurationMode = "countdown" | "pomodoro" | "intervals";

const isDurationMode = (mode: TimerMode): mode is DurationMode =>
  mode === "countdown" || mode === "pomodoro" || mode === "intervals";

/** Matches the `@media (max-width: 850px)` off-canvas sidebar breakpoint. */
const MOBILE_NAV_QUERY = "(max-width: 850px)";

function matchesMobileNavLayout(): boolean {
  try {
    return typeof window.matchMedia === "function"
      ? window.matchMedia(MOBILE_NAV_QUERY).matches
      : true;
  } catch {
    return true;
  }
}

interface FrozenSettings {
  mode: DurationMode;
  settings: TimerSettings;
}

export default function App() {
  const [mode, setMode] = useState<TimerMode>("stopwatch");
  const [boot] = useState(loadPreferencesSnapshot);
  const [preferences, setPreferences] = useState(boot.preferences);
  const preferencesRef = useRef(preferences);
  const knownRawRef = useRef(boot.raw);
  // Settings captured when a duration timer starts; external edits apply after reset.
  const [frozen, setFrozen] = useState<FrozenSettings | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [mobileNavLayout, setMobileNavLayout] = useState(
    matchesMobileNavLayout,
  );
  const [invalidTimestampDraft, setInvalidTimestampDraft] = useState(false);
  const [fullscreen, setFullscreen] = useState(isFullscreen);
  const [fullscreenMessage, setFullscreenMessage] = useState<string | null>(
    null,
  );
  const fullscreenSupported = isFullscreenSupported();
  const { soundEnabled, customPresets } = preferences;
  const storedSettings = preferences.settings;
  const settings = useMemo<TimerSettings>(
    () =>
      frozen && frozen.mode === mode
        ? { ...storedSettings, [frozen.mode]: frozen.settings[frozen.mode] }
        : storedSettings,
    [frozen, mode, storedSettings],
  );
  const { view, session, phases, startPause, reset, lap } = useTimer(
    mode,
    settings,
  );
  const timestampView = useTimestampTimer(
    mode === "timestamp",
    settings.timestamp.targetIso,
  );
  const clockView = useClock(mode === "clock", settings.clock);
  const isAmbientClock = mode === "clock";
  const isClockScreensaver = isAmbientClock && fullscreen;
  const locked =
    mode !== "timestamp" &&
    mode !== "clock" &&
    (view.status === "running" || view.status === "paused");
  const invalidCountdown =
    mode === "countdown" &&
    settings.countdown.minutes === 0 &&
    settings.countdown.seconds === 0;
  const { title, subtitle } = MODES[mode];
  const phaseMarker = `${mode}:${view.phaseIndex}:${view.status}`;

  const sidebarRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const topbarFullscreenBtnRef = useRef<HTMLButtonElement | null>(null);
  const clockFullscreenBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastFullscreenTriggerRef = useRef<"topbar" | "clock" | null>(null);
  const wasClockScreensaverRef = useRef(isClockScreensaver);
  const wasMobileNavRef = useRef(mobileNav);
  const restoreMobileNavFocusRef = useRef(false);

  const lastSignal = useRef({
    mode,
    phaseIndex: view.phaseIndex,
    status: view.status,
  });
  const lastTimestampSignal = useRef({
    mode,
    targetIso: settings.timestamp.targetIso,
    status: timestampView.status,
  });

  useEffect(
    () =>
      subscribeFullscreenChange((nextFullscreen) => {
        setFullscreen(nextFullscreen);
        setFullscreenMessage(null);
      }),
    [],
  );

  useEffect(
    () =>
      subscribePreferences((incoming, raw) => {
        knownRawRef.current = raw;
        preferencesRef.current = incoming;
        setPreferences(incoming);
      }),
    [],
  );

  useEffect(() => {
    if (frozen && (frozen.mode !== mode || view.status === "idle")) {
      setFrozen(null);
    }
  }, [frozen, mode, view.status]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    let query: MediaQueryList;
    try {
      query = window.matchMedia(MOBILE_NAV_QUERY);
    } catch {
      return;
    }
    const onChange = () => {
      setMobileNavLayout(query.matches);
      if (!query.matches) setMobileNav(false);
    };
    onChange();
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    const prev = wasClockScreensaverRef.current;
    wasClockScreensaverRef.current = isClockScreensaver;
    if (!prev && isClockScreensaver) {
      clockFullscreenBtnRef.current?.focus();
    } else if (prev && !isClockScreensaver) {
      const target =
        lastFullscreenTriggerRef.current === "topbar"
          ? (topbarFullscreenBtnRef.current ?? clockFullscreenBtnRef.current)
          : (clockFullscreenBtnRef.current ?? topbarFullscreenBtnRef.current);
      target?.focus();
    }
  }, [isClockScreensaver]);

  useEffect(() => {
    const prev = wasMobileNavRef.current;
    wasMobileNavRef.current = mobileNav;
    if (!prev && mobileNav) {
      const selectedNav = sidebarRef.current?.querySelector<HTMLButtonElement>(
        ".mode-nav-item.selected, .mode-nav-item",
      );
      selectedNav?.focus();
    } else if (prev && !mobileNav && restoreMobileNavFocusRef.current) {
      restoreMobileNavFocusRef.current = false;
      menuButtonRef.current?.focus();
    }
  }, [mobileNav]);

  /** Pure updaters only: storage I/O happens here, outside React state updaters. */
  const commitPreferences = useCallback(
    (updater: (latest: PersistedPreferences) => PersistedPreferences) => {
      const result = updateStoredPreferences(
        preferencesRef.current,
        updater,
        knownRawRef.current,
      );
      knownRawRef.current = result.raw;
      preferencesRef.current = result.preferences;
      setPreferences(result.preferences);
    },
    [],
  );

  const handleToggleFullscreen = useCallback(
    async (source: "topbar" | "clock") => {
      lastFullscreenTriggerRef.current = source;
      setFullscreenMessage(null);
      const result = await toggleFullscreen();
      if (result === "unsupported") {
        setFullscreenMessage("Fullscreen is unavailable in this browser.");
      } else if (result === "denied") {
        setFullscreenMessage("Fullscreen request was blocked by the browser.");
      }
    },
    [],
  );

  const closeMobileNav = useCallback((restoreFocus: boolean) => {
    restoreMobileNavFocusRef.current = restoreFocus;
    setMobileNav(false);
  }, []);

  const handleStartPause = useCallback(() => {
    if (mode === "timestamp" || mode === "clock" || invalidCountdown) return;
    if (view.status !== "running" && soundEnabled) {
      unlockAudio();
    }
    if (view.status === "idle" && isDurationMode(mode)) {
      setFrozen({ mode, settings: structuredClone(settings) });
    }
    startPause();
  }, [invalidCountdown, mode, settings, soundEnabled, startPause, view.status]);

  useEffect(() => {
    const last = lastSignal.current;
    if (
      mode !== "timestamp" &&
      mode !== "clock" &&
      soundEnabled &&
      last.mode === mode &&
      (view.status === "running" || view.status === "completed") &&
      (view.phaseIndex !== last.phaseIndex ||
        (view.status === "completed" && last.status !== "completed"))
    ) {
      playPhaseSignal(view.status === "completed");
    }
    lastSignal.current = {
      mode,
      phaseIndex: view.phaseIndex,
      status: view.status,
    };
    // The marker changes only when a phase/status changes, not on every 40 ms frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseMarker, soundEnabled]);

  useEffect(() => {
    const last = lastTimestampSignal.current;
    if (
      mode === "timestamp" &&
      soundEnabled &&
      last.mode === "timestamp" &&
      last.targetIso === settings.timestamp.targetIso &&
      last.status === "running" &&
      timestampView.status === "completed"
    ) {
      playPhaseSignal(true);
    }
    lastTimestampSignal.current = {
      mode,
      targetIso: settings.timestamp.targetIso,
      status: timestampView.status,
    };
  }, [mode, settings.timestamp.targetIso, soundEnabled, timestampView.status]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && mobileNav) {
        closeMobileNav(true);
        return;
      }
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey)
        return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      if (mode === "timestamp" || mode === "clock") return;
      if (event.code === "Space") {
        if (target?.closest("button, a[href], summary")) return;
        event.preventDefault();
        handleStartPause();
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "r") reset();
      if (key === "l" && mode === "stopwatch") lap();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeMobileNav, handleStartPause, lap, mobileNav, mode, reset]);

  function updateModeConfig<M extends Exclude<TimerMode, "stopwatch">>(
    key: M,
    patch: Partial<TimerSettings[M]>,
  ): void {
    if (locked) return;
    if (key === "timestamp" && soundEnabled) {
      unlockAudio();
    }
    if (frozen) setFrozen(null);
    commitPreferences((latest) => ({
      ...latest,
      settings: {
        ...latest.settings,
        [key]: { ...latest.settings[key], ...patch },
      },
    }));
  }

  function choosePreset(preset: Preset): void {
    if (locked) return;
    if (preset.mode === "timestamp" && soundEnabled) {
      unlockAudio();
    }
    commitPreferences((latest) => ({
      ...latest,
      settings: applyPresetSettings(latest.settings, preset),
    }));
    setMode(preset.mode);
    closeMobileNav(false);
  }

  function addPreset(name: string): void {
    if (
      !name ||
      mode === "clock" ||
      customPresets.length >= 30 ||
      (mode === "timestamp" && (invalidTimestampDraft || !timestampView.valid))
    ) {
      return;
    }
    const snapshotSettings = structuredClone(settings);
    const trimmedName = name.slice(0, 40);
    const presetMode = mode;
    // Generate the id once, outside the updater, so the updater stays pure.
    const presetId =
      crypto?.randomUUID?.() ??
      `preset-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    commitPreferences((latest) => {
      if (
        latest.customPresets.length >= 30 ||
        latest.customPresets.some((item) => item.id === presetId)
      ) {
        return latest;
      }
      const preset: Preset = {
        id: presetId,
        name: trimmedName,
        mode: presetMode,
        settings: snapshotSettings,
      };
      return {
        ...latest,
        customPresets: [...latest.customPresets, preset],
      };
    });
  }

  function deletePreset(id: string): void {
    commitPreferences((latest) => ({
      ...latest,
      customPresets: latest.customPresets.filter((item) => item.id !== id),
    }));
  }

  function handleToggleSound(): void {
    const nextSoundEnabled = !preferencesRef.current.soundEnabled;
    if (nextSoundEnabled) unlockAudio();
    commitPreferences((latest) => ({
      ...latest,
      soundEnabled: nextSoundEnabled,
    }));
  }

  const phaseTimeTotal = phases.length ? totalDuration(phases) : null;

  if (isClockScreensaver) {
    return (
      <div className="app-shell screensaver-shell">
        <main className="screensaver-main">
          <ClockScreensaver
            clockView={clockView}
            config={settings.clock}
            fullscreen={true}
            fullscreenSupported={fullscreenSupported}
            fullscreenMessage={fullscreenMessage}
            fullscreenButtonRef={clockFullscreenBtnRef}
            onUpdateConfig={(patch) => updateModeConfig("clock", patch)}
            onToggleFullscreen={() => void handleToggleFullscreen("clock")}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        mode={mode}
        mobileNav={mobileNav}
        sidebarRef={sidebarRef}
        onSelectMode={(nextMode) => {
          if (nextMode === "timestamp" && soundEnabled) {
            unlockAudio();
          }
          setInvalidTimestampDraft(false);
          setFullscreenMessage(null);
          setMode(nextMode);
          closeMobileNav(false);
        }}
      />

      <main className="main-area" inert={mobileNav && mobileNavLayout}>
        <Topbar
          mode={mode}
          mobileNav={mobileNav}
          soundEnabled={soundEnabled}
          fullscreen={fullscreen}
          fullscreenSupported={fullscreenSupported}
          menuButtonRef={menuButtonRef}
          fullscreenButtonRef={topbarFullscreenBtnRef}
          onToggleMobileNav={() => {
            if (mobileNav) {
              closeMobileNav(true);
            } else {
              setMobileNav(true);
            }
          }}
          onToggleSound={handleToggleSound}
          onToggleFullscreen={() => void handleToggleFullscreen("topbar")}
        />

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-line" />{" "}
                {MODES[mode].label.toUpperCase()} MODE
              </div>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
            <div className="heading-stamp">
              <ShieldCheck size={16} /> NO ACCOUNT. NO DISTRACTIONS.
            </div>
          </div>

          {!isAmbientClock && (
            <div className="app-notice-region" role="status" aria-live="polite">
              {fullscreenMessage && (
                <p className="app-notice">{fullscreenMessage}</p>
              )}
            </div>
          )}

          {isAmbientClock ? (
            <ClockScreensaver
              clockView={clockView}
              config={settings.clock}
              fullscreen={false}
              fullscreenSupported={fullscreenSupported}
              fullscreenMessage={fullscreenMessage}
              fullscreenButtonRef={clockFullscreenBtnRef}
              onUpdateConfig={(patch) => updateModeConfig("clock", patch)}
              onToggleFullscreen={() => void handleToggleFullscreen("clock")}
            />
          ) : (
            <>
              <div className="workspace-grid">
                <TimerDial
                  mode={mode}
                  view={view}
                  timestampView={timestampView}
                  timestampLabel={settings.timestamp.label}
                  laps={session.laps}
                  invalidCountdown={invalidCountdown}
                  onStartPause={handleStartPause}
                  onReset={reset}
                  onLap={lap}
                />

                <aside
                  className="control-stack"
                  aria-label="Timer configuration"
                >
                  <SettingsPanel
                    mode={mode}
                    settings={settings}
                    locked={locked}
                    invalidCountdown={invalidCountdown}
                    phaseTimeTotal={phaseTimeTotal}
                    timestampView={timestampView}
                    onTimestampDraftInvalidChange={setInvalidTimestampDraft}
                    onUpdateModeConfig={updateModeConfig}
                  />
                  <PresetsPanel
                    customPresets={customPresets}
                    locked={locked}
                    canSavePreset={
                      !(
                        mode === "timestamp" &&
                        (invalidTimestampDraft || !timestampView.valid)
                      )
                    }
                    onChoosePreset={(preset) => {
                      setInvalidTimestampDraft(false);
                      choosePreset(preset);
                    }}
                    onAddPreset={addPreset}
                    onDeletePreset={deletePreset}
                  />
                </aside>
              </div>

              <SessionTimeline
                mode={mode}
                view={view}
                timestampView={timestampView}
                phases={phases}
                laps={session.laps}
                onExportLaps={() => downloadLapsCsv(session.laps)}
              />
            </>
          )}

          <footer className="app-footer">
            <span>AIKA VIESTIN © 2026 · BUILT FOR FOCUS</span>
            <span>
              MADE TO BE TESTED <span className="footer-sparkle">✳</span>
            </span>
          </footer>
        </div>
      </main>

      {mobileNav && (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={() => closeMobileNav(true)}
        >
          <X size={24} />
        </button>
      )}
    </div>
  );
}

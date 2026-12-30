import { useCallback, useEffect, useRef, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { playPhaseSignal, unlockAudio } from "./adapters/audio";
import { downloadLapsCsv } from "./adapters/csv";
import { toggleFullscreen } from "./adapters/fullscreen";
import { PresetsPanel } from "./components/PresetsPanel";
import { SessionTimeline } from "./components/SessionTimeline";
import { SettingsPanel } from "./components/SettingsPanel";
import { Sidebar } from "./components/Sidebar";
import { TimerDial } from "./components/TimerDial";
import { Topbar } from "./components/Topbar";
import {
  applyPresetSettings,
  loadPreferences,
  savePreferences,
  type Preset,
} from "./domain/storage";
import {
  totalDuration,
  type TimerMode,
  type TimerSettings,
} from "./domain/timer";
import { useTimer } from "./hooks/useTimer";
import { useTimestampTimer } from "./hooks/useTimestampTimer";
import { MODES } from "./modes";

export default function App() {
  const [mode, setMode] = useState<TimerMode>("stopwatch");
  const [preferences, setPreferences] = useState(loadPreferences);
  const [mobileNav, setMobileNav] = useState(false);
  const [invalidTimestampDraft, setInvalidTimestampDraft] = useState(false);
  const { settings, soundEnabled, customPresets } = preferences;
  const { view, session, phases, startPause, reset, lap } = useTimer(
    mode,
    settings,
  );
  const timestampView = useTimestampTimer(
    mode === "timestamp",
    settings.timestamp.targetIso,
  );
  const locked =
    mode !== "timestamp" &&
    (view.status === "running" || view.status === "paused");
  const invalidCountdown =
    mode === "countdown" &&
    settings.countdown.minutes === 0 &&
    settings.countdown.seconds === 0;
  const { title, subtitle } = MODES[mode];
  const phaseMarker = `${mode}:${view.phaseIndex}:${view.status}`;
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

  const handleStartPause = useCallback(() => {
    if (mode === "timestamp" || invalidCountdown) return;
    if (view.status !== "running" && soundEnabled) {
      unlockAudio();
    }
    startPause();
  }, [invalidCountdown, mode, soundEnabled, startPause, view.status]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    const last = lastSignal.current;
    if (
      mode !== "timestamp" &&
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
        setMobileNav(false);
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
      if (mode === "timestamp") return;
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
  }, [handleStartPause, lap, mobileNav, mode, reset]);

  function updateSettings(next: TimerSettings): void {
    if (locked) return;
    setPreferences((p) => ({ ...p, settings: next }));
  }

  function updateModeConfig<M extends Exclude<TimerMode, "stopwatch">>(
    key: M,
    patch: Partial<TimerSettings[M]>,
  ): void {
    if (key === "timestamp" && soundEnabled) {
      unlockAudio();
    }
    updateSettings({ ...settings, [key]: { ...settings[key], ...patch } });
  }

  function choosePreset(preset: Preset): void {
    if (locked) return;
    if (preset.mode === "timestamp" && soundEnabled) {
      unlockAudio();
    }
    setPreferences((p) => ({
      ...p,
      settings: applyPresetSettings(p.settings, preset),
    }));
    setMode(preset.mode);
    setMobileNav(false);
  }

  function addPreset(name: string): void {
    if (
      !name ||
      customPresets.length >= 30 ||
      (mode === "timestamp" && (invalidTimestampDraft || !timestampView.valid))
    ) {
      return;
    }
    const preset: Preset = {
      id:
        crypto?.randomUUID?.() ??
        `preset-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: name.slice(0, 40),
      mode,
      settings: structuredClone(settings),
    };
    setPreferences((p) => ({
      ...p,
      customPresets: [...p.customPresets, preset],
    }));
  }

  function deletePreset(id: string): void {
    setPreferences((old) => ({
      ...old,
      customPresets: old.customPresets.filter((item) => item.id !== id),
    }));
  }

  function handleToggleSound(): void {
    setPreferences((p) => {
      const nextSoundEnabled = !p.soundEnabled;
      if (nextSoundEnabled) unlockAudio();
      return { ...p, soundEnabled: nextSoundEnabled };
    });
  }

  const phaseTimeTotal = phases.length ? totalDuration(phases) : null;

  return (
    <div className="app-shell">
      <Sidebar
        mode={mode}
        mobileNav={mobileNav}
        onSelectMode={(nextMode) => {
          if (nextMode === "timestamp" && soundEnabled) {
            unlockAudio();
          }
          setInvalidTimestampDraft(false);
          setMode(nextMode);
          setMobileNav(false);
        }}
      />

      <main className="main-area">
        <Topbar
          mode={mode}
          mobileNav={mobileNav}
          soundEnabled={soundEnabled}
          onToggleMobileNav={() => setMobileNav((v) => !v)}
          onToggleSound={handleToggleSound}
          onToggleFullscreen={toggleFullscreen}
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

            <aside className="control-stack" aria-label="Timer configuration">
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
          onClick={() => setMobileNav(false)}
        >
          <X size={24} />
        </button>
      )}
    </div>
  );
}

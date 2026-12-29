import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  AudioLines,
  BrainCircuit,
  Check,
  ChevronRight,
  Clock3,
  Download,
  Flag,
  Fullscreen,
  Hourglass,
  Keyboard,
  Menu,
  Pause,
  Play,
  Plus,
  Repeat2,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatTime, type TimerMode, type TimerSettings } from "./domain/timer";
import {
  BUILT_IN_PRESETS,
  loadPreferences,
  savePreferences,
  type Preset,
} from "./domain/storage";
import { useTimer } from "./hooks/useTimer";

type ModeDetails = {
  label: string;
  title: string;
  subtitle: string;
  description: string;
  icon: typeof Timer;
};
const MODES: Record<TimerMode, ModeDetails> = {
  stopwatch: {
    label: "Stopwatch",
    title: "Every second counts.",
    subtitle: "Measure your moments with precision.",
    description: "Measure time, capture laps and find your pace.",
    icon: Timer,
  },
  countdown: {
    label: "Countdown",
    title: "Make every moment count.",
    subtitle: "A simple countdown for whatever is next.",
    description: "Pick a duration. Stay in the moment.",
    icon: Hourglass,
  },
  pomodoro: {
    label: "Pomodoro",
    title: "Find your focus.",
    subtitle: "Build momentum, one session at a time.",
    description: "Deep work and intentional breaks.",
    icon: BrainCircuit,
  },
  intervals: {
    label: "Intervals",
    title: "Push. Recover. Repeat.",
    subtitle: "Training sessions, perfectly paced.",
    description: "Your workout, on your schedule.",
    icon: Repeat2,
  },
};

function signal(completed: boolean): void {
  try {
    const AudioContextCtor = window.AudioContext;
    if (!AudioContextCtor) return;
    const context = new AudioContextCtor();
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = "sine";
    tone.frequency.value = completed ? 950 : 680;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      context.currentTime + (completed ? 0.32 : 0.18),
    );
    tone.connect(gain);
    gain.connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + (completed ? 0.34 : 0.2));
    tone.onended = () => {
      void context.close();
    };
  } catch {
    /* Sound is optional when browser policy disallows autoplay. */
  }
}

function NumberSetting({
  label,
  value,
  min,
  max,
  unit,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label className="setting-field">
      <span className="setting-label">{label}</span>
      <span className="number-wrap">
        <input
          className="number-input"
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step="1"
          value={value}
          disabled={disabled}
          onChange={(e) => {
            if (e.target.value === "") return;
            const next = Number(e.target.value);
            if (Number.isFinite(next))
              onChange(Math.min(max, Math.max(min, Math.floor(next))));
          }}
        />
        <span className="number-unit">{unit}</span>
      </span>
    </label>
  );
}

const labelForKind: Record<string, string> = {
  countdown: "Countdown",
  focus: "Focus",
  shortBreak: "Short break",
  longBreak: "Long break",
  prepare: "Get ready",
  work: "Work",
  rest: "Rest",
};

export default function App() {
  const [mode, setMode] = useState<TimerMode>("stopwatch");
  const [preferences, setPreferences] = useState(loadPreferences);
  const [showPresetForm, setShowPresetForm] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const { view, session, phases, startPause, reset, lap } = useTimer(
    mode,
    preferences.settings,
  );
  const { settings, soundEnabled, customPresets } = preferences;
  const locked = view.status === "running" || view.status === "paused";
  const displayMs =
    mode === "stopwatch" ? view.elapsedMs : (view.phaseRemainingMs ?? 0);
  const display = formatTime(
    displayMs,
    mode === "stopwatch" ? "centiseconds" : "seconds",
  );
  const phaseLabel =
    view.status === "completed"
      ? "SESSION COMPLETE"
      : (view.phase?.label ?? "Stopwatch").toUpperCase();
  const mainButtonLabel =
    view.status === "running"
      ? "Pause"
      : view.status === "paused"
        ? "Resume"
        : view.status === "completed"
          ? "Completed"
          : "Start timer";
  const arcProgress = view.phaseProgress;
  const { title, subtitle } = MODES[mode];
  const phaseMarker = `${mode}:${view.phaseIndex}:${view.status}`;
  const lastSignal = useRef({
    mode,
    phaseIndex: view.phaseIndex,
    status: view.status,
  });

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);
  useEffect(() => {
    const last = lastSignal.current;
    if (
      soundEnabled &&
      last.mode === mode &&
      (view.status === "running" || view.status === "completed") &&
      (view.phaseIndex !== last.phaseIndex ||
        (view.status === "completed" && last.status !== "completed"))
    ) {
      signal(view.status === "completed");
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
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey)
        return;
      const target = event.target as HTMLElement;
      if (
        target.closest(
          'input, textarea, select, button, [contenteditable="true"]',
        )
      )
        return;
      if (event.code === "Space") {
        event.preventDefault();
        startPause();
      }
      if (event.key.toLowerCase() === "r") reset();
      if (event.key.toLowerCase() === "l" && mode === "stopwatch") lap();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lap, mode, reset, startPause]);

  function updateSettings(next: TimerSettings): void {
    if (locked) return;
    setPreferences((p) => ({ ...p, settings: next }));
  }
  function updateModeConfig<M extends Exclude<TimerMode, "stopwatch">>(
    key: M,
    patch: Partial<TimerSettings[M]>,
  ): void {
    updateSettings({ ...settings, [key]: { ...settings[key], ...patch } });
  }
  function choosePreset(preset: Preset): void {
    setPreferences((p) => ({
      ...p,
      settings: structuredClone(preset.settings),
    }));
    setMode(preset.mode);
    setMobileNav(false);
  }
  function addPreset(event: FormEvent): void {
    event.preventDefault();
    const name = presetName.trim();
    if (!name || customPresets.length >= 30) return;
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
    setPresetName("");
    setShowPresetForm(false);
  }
  function exportLaps(): void {
    const lines = [
      "lap,split_ms,total_ms",
      ...session.laps.map(
        (l) => `${l.number},${Math.floor(l.lapMs)},${Math.floor(l.elapsedMs)}`,
      ),
    ];
    const blob = new Blob([lines.join("\n") + "\n"], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "aika-viestin-laps.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }
  function enterFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen();
    }
  }

  const clockwise = 2 * Math.PI * 142;
  const phaseProgress = mode === "stopwatch" ? view.progress : arcProgress;
  const stats: { label: string; value: string; icon: typeof Timer }[] =
    mode === "stopwatch"
      ? [
          {
            label: "Laps captured",
            value: String(session.laps.length).padStart(2, "0"),
            icon: Flag,
          },
          {
            label: "Last split",
            value: session.laps.length
              ? formatTime(session.laps.at(-1)!.lapMs, "centiseconds")
              : "—",
            icon: Clock3,
          },
          {
            label: "Time elapsed",
            value: formatTime(view.elapsedMs),
            icon: Activity,
          },
        ]
      : [
          {
            label: "Session progress",
            value: `${Math.round(view.progress * 100)}%`,
            icon: Activity,
          },
          {
            label: "Phase",
            value: `${view.phaseIndex + 1} / ${Math.max(view.phaseCount, 1)}`,
            icon: Clock3,
          },
          {
            label: "Total remaining",
            value: formatTime(view.remainingMs ?? 0),
            icon: Timer,
          },
        ];
  const invalidCountdown =
    mode === "countdown" &&
    settings.countdown.minutes === 0 &&
    settings.countdown.seconds === 0;
  const phaseTimeTotal = phases.length
    ? phases.reduce((acc, phase) => acc + phase.durationMs, 0)
    : null;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand">
          <span className="brand-mark">
            <Timer size={23} strokeWidth={2.4} />
          </span>
          <div>
            <strong>
              AIKA <span>VIESTIN</span>
            </strong>
            <small>YOUR TIME, ENGINEERED</small>
          </div>
        </div>
        <div className="sidebar-group-title">WORKSPACE</div>
        <nav className="mode-nav" aria-label="Timer modes">
          {(Object.entries(MODES) as [TimerMode, ModeDetails][]).map(
            ([id, item]) => {
              const Icon = item.icon;
              return (
                <button
                  key={id}
                  type="button"
                  className={`mode-nav-item ${mode === id ? "selected" : ""}`}
                  aria-current={mode === id ? "page" : undefined}
                  onClick={() => {
                    setMode(id);
                    setMobileNav(false);
                  }}
                >
                  <Icon size={20} strokeWidth={1.8} />
                  <span>{item.label}</span>
                  {mode === id && (
                    <ChevronRight size={17} className="nav-chevron" />
                  )}
                </button>
              );
            },
          )}
        </nav>
        <div className="sidebar-spacer" />
        <div className="hint-panel">
          <span className="hint-icon">
            <Keyboard size={18} />
          </span>
          <strong>Keyboard shortcuts</strong>
          <p>
            <kbd>Space</kbd> Start / pause
          </p>
          <p>
            <kbd>R</kbd> Reset timer
          </p>
          <p>
            <kbd>L</kbd> Record lap
          </p>
        </div>
        <div className="sidebar-footer">
          <span className="online-dot" /> A small tool for big moments{" "}
          <span className="version">v0.1</span>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              aria-label="Open navigation"
              className="icon-button mobile-menu"
              onClick={() => setMobileNav((v) => !v)}
            >
              <Menu size={21} />
            </button>
            <span className="breadcrumb">Workspace</span>
            <ChevronRight size={15} className="muted-icon" />
            <span className="breadcrumb-current">{MODES[mode].label}</span>
          </div>
          <div className="topbar-actions">
            <span className="session-badge">
              <span className="online-dot" /> LOCAL-FIRST
            </span>
            <button
              type="button"
              className="icon-button"
              title="Toggle sound"
              aria-label={soundEnabled ? "Mute alerts" : "Enable alerts"}
              onClick={() =>
                setPreferences((p) => ({ ...p, soundEnabled: !p.soundEnabled }))
              }
            >
              {soundEnabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
            </button>
            <button
              type="button"
              className="icon-button"
              title="Toggle fullscreen"
              aria-label="Toggle fullscreen"
              onClick={enterFullscreen}
            >
              <Fullscreen size={19} />
            </button>
          </div>
        </header>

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
            <section className="timer-card card" aria-label="Timer workspace">
              <div className="card-topline">
                <span className="tiny-label">
                  <span className={`state-dot ${view.status}`} />
                  {view.status.toUpperCase()}
                </span>
                <span className="tiny-label">
                  {mode === "stopwatch" ? "HIGH PRECISION" : "AUTO-ADVANCE"}
                </span>
              </div>
              <div className="dial-container">
                <svg
                  className="timer-ring"
                  viewBox="0 0 340 340"
                  role="img"
                  aria-label={`Progress ${Math.round(phaseProgress * 100)} percent`}
                >
                  <circle
                    cx="170"
                    cy="170"
                    r="142"
                    className="ring-track"
                    fill="none"
                    strokeWidth="7"
                  />
                  <circle
                    cx="170"
                    cy="170"
                    r="142"
                    className="ring-progress"
                    fill="none"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={clockwise}
                    strokeDashoffset={clockwise * (1 - phaseProgress)}
                    transform="rotate(-90 170 170)"
                  />
                  {[0, 90, 180, 270].map((deg) => (
                    <circle
                      key={deg}
                      cx="170"
                      cy="12"
                      r="2.6"
                      fill="#465768"
                      transform={`rotate(${deg} 170 170)`}
                    />
                  ))}
                </svg>
                <div className="dial-content">
                  <span
                    className="dial-kicker"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {phaseLabel}
                  </span>
                  <div
                    className={`clock-display ${mode === "stopwatch" ? "with-fractions" : ""}`}
                    aria-label={`${display} on timer`}
                  >
                    {display}
                  </div>
                  <span className="dial-caption">
                    {view.status === "completed"
                      ? "Nicely done. Ready for another?"
                      : mode === "stopwatch"
                        ? "HOURS · MINUTES · SECONDS"
                        : `ROUND ${view.phase?.round ?? 1} OF ${view.phase?.rounds ?? 1}`}
                  </span>
                </div>
              </div>
              <div className="timer-actions">
                <button
                  type="button"
                  className="action-secondary"
                  onClick={reset}
                  title="Reset (R)"
                >
                  <RotateCcw size={19} />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  className="action-primary"
                  onClick={startPause}
                  disabled={view.status === "completed" || invalidCountdown}
                  title="Start or pause (Space)"
                >
                  {view.status === "running" ? (
                    <Pause size={21} fill="currentColor" />
                  ) : (
                    <Play size={21} fill="currentColor" />
                  )}
                  <span>{mainButtonLabel}</span>
                </button>
                <button
                  type="button"
                  className="action-secondary"
                  disabled={mode !== "stopwatch" || view.status !== "running"}
                  onClick={lap}
                  title="Record lap (L)"
                >
                  <Flag size={19} />
                  <span>Lap</span>
                </button>
              </div>
              <div className="stats-bar">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div className="stat" key={stat.label}>
                      <span className="stat-label">
                        <Icon size={14} />
                        {stat.label}
                      </span>
                      <strong>{stat.value}</strong>
                    </div>
                  );
                })}
              </div>
            </section>

            <aside className="control-stack" aria-label="Timer configuration">
              <section className="settings-card card">
                <div className="section-heading">
                  <div className="section-heading-left">
                    <span className="heading-icon">
                      <Settings2 size={19} />
                    </span>
                    <div>
                      <h2>Configuration</h2>
                      <p>Dial in your session</p>
                    </div>
                  </div>
                  {locked && (
                    <span className="locked-label">RESET TO EDIT</span>
                  )}
                </div>
                <div className="settings-body">
                  {mode === "stopwatch" && (
                    <div className="simple-message">
                      <span className="simple-message-icon">
                        <Flag size={22} />
                      </span>
                      <h3>Ready when you are.</h3>
                      <p>
                        Your stopwatch is set for unlimited time. Record laps as
                        you go, then export your splits to CSV.
                      </p>
                      <div className="mini-feature">
                        <Check size={15} /> Centisecond display
                      </div>
                      <div className="mini-feature">
                        <Check size={15} /> Unlimited lap capture
                      </div>
                      <div className="mini-feature">
                        <Check size={15} /> CSV export
                      </div>
                    </div>
                  )}
                  {mode === "countdown" && (
                    <div className="settings-grid">
                      <NumberSetting
                        label="Minutes"
                        min={0}
                        max={240}
                        unit="min"
                        value={settings.countdown.minutes}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("countdown", { minutes: v })
                        }
                      />
                      <NumberSetting
                        label="Seconds"
                        min={0}
                        max={59}
                        unit="sec"
                        value={settings.countdown.seconds}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("countdown", { seconds: v })
                        }
                      />
                    </div>
                  )}
                  {mode === "pomodoro" && (
                    <div className="settings-grid">
                      <NumberSetting
                        label="Focus"
                        min={1}
                        max={120}
                        unit="min"
                        value={settings.pomodoro.focusMinutes}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("pomodoro", { focusMinutes: v })
                        }
                      />
                      <NumberSetting
                        label="Short break"
                        min={1}
                        max={60}
                        unit="min"
                        value={settings.pomodoro.shortBreakMinutes}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("pomodoro", { shortBreakMinutes: v })
                        }
                      />
                      <NumberSetting
                        label="Long break"
                        min={1}
                        max={120}
                        unit="min"
                        value={settings.pomodoro.longBreakMinutes}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("pomodoro", { longBreakMinutes: v })
                        }
                      />
                      <NumberSetting
                        label="Focus rounds"
                        min={1}
                        max={12}
                        unit="×"
                        value={settings.pomodoro.rounds}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("pomodoro", { rounds: v })
                        }
                      />
                    </div>
                  )}
                  {mode === "intervals" && (
                    <div className="settings-grid">
                      <NumberSetting
                        label="Prepare"
                        min={0}
                        max={600}
                        unit="sec"
                        value={settings.intervals.prepareSeconds}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("intervals", { prepareSeconds: v })
                        }
                      />
                      <NumberSetting
                        label="Work"
                        min={1}
                        max={3600}
                        unit="sec"
                        value={settings.intervals.workSeconds}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("intervals", { workSeconds: v })
                        }
                      />
                      <NumberSetting
                        label="Rest"
                        min={1}
                        max={3600}
                        unit="sec"
                        value={settings.intervals.restSeconds}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("intervals", { restSeconds: v })
                        }
                      />
                      <NumberSetting
                        label="Rounds"
                        min={1}
                        max={50}
                        unit="×"
                        value={settings.intervals.rounds}
                        disabled={locked}
                        onChange={(v) =>
                          updateModeConfig("intervals", { rounds: v })
                        }
                      />
                    </div>
                  )}
                  {invalidCountdown && (
                    <p role="alert" className="validation-text">
                      Set at least 1 second to start.
                    </p>
                  )}
                  {mode !== "stopwatch" && (
                    <div className="duration-summary">
                      <Clock3 size={17} />
                      <span>Total session</span>
                      <strong>{formatTime(phaseTimeTotal ?? 0)}</strong>
                    </div>
                  )}
                </div>
              </section>
              <section className="presets-card card">
                <div className="section-heading presets-header">
                  <div className="section-heading-left">
                    <span className="heading-icon amber">
                      <Activity size={19} />
                    </span>
                    <div>
                      <h2>Quick presets</h2>
                      <p>One tap to get going</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="add-preset-btn"
                    onClick={() => setShowPresetForm((v) => !v)}
                    aria-label="Save custom preset"
                  >
                    <Plus size={18} />
                  </button>
                </div>
                {showPresetForm && (
                  <form className="preset-form" onSubmit={addPreset}>
                    <input
                      aria-label="Preset name"
                      maxLength={40}
                      value={presetName}
                      placeholder="Name your preset…"
                      onChange={(e) => setPresetName(e.target.value)}
                      required
                    />
                    <button
                      type="submit"
                      disabled={
                        !presetName.trim() || customPresets.length >= 30
                      }
                    >
                      Save
                    </button>
                  </form>
                )}
                <div className="preset-list">
                  {[...BUILT_IN_PRESETS, ...customPresets].map((p) => {
                    const Icon = MODES[p.mode].icon;
                    return (
                      <div className="preset-row" key={p.id}>
                        <button type="button" onClick={() => choosePreset(p)}>
                          <span className="preset-icon">
                            <Icon size={17} />
                          </span>
                          <span className="preset-name">
                            {p.name}
                            <small>{MODES[p.mode].label}</small>
                          </span>
                          <ChevronRight size={16} className="preset-arrow" />
                        </button>
                        {!p.builtIn && (
                          <button
                            type="button"
                            className="remove-preset"
                            aria-label={`Delete preset ${p.name}`}
                            onClick={() =>
                              setPreferences((old) => ({
                                ...old,
                                customPresets: old.customPresets.filter(
                                  (item) => item.id !== p.id,
                                ),
                              }))
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </aside>
          </div>
          <div className="below-grid">
            <section className="timeline-card card">
              <div className="bottom-section-title">
                <div>
                  <h2>
                    {mode === "stopwatch" ? "Lap history" : "Session timeline"}
                  </h2>
                  <p>
                    {mode === "stopwatch"
                      ? "Your split times, in one place."
                      : "See what comes next in your session."}
                  </p>
                </div>
                {mode === "stopwatch" ? (
                  <button
                    type="button"
                    className="subtle-button"
                    disabled={!session.laps.length}
                    onClick={exportLaps}
                  >
                    <Download size={16} /> Export CSV
                  </button>
                ) : (
                  <span className="tiny-label">{phases.length} PHASES</span>
                )}
              </div>
              {mode === "stopwatch" ? (
                session.laps.length ? (
                  <div className="laps-list">
                    <div className="laps-header">
                      <span>Lap</span>
                      <span>Split</span>
                      <span>Total</span>
                    </div>
                    {[...session.laps]
                      .reverse()
                      .slice(0, 100)
                      .map((l) => (
                        <div className="lap-row" key={l.number}>
                          <strong>#{String(l.number).padStart(2, "0")}</strong>
                          <span>{formatTime(l.lapMs, "centiseconds")}</span>
                          <span>{formatTime(l.elapsedMs, "centiseconds")}</span>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="empty-timeline">
                    <Flag size={22} />
                    <span>No laps yet. Start your timer and tap Lap.</span>
                  </div>
                )
              ) : (
                <div className="timeline-content">
                  <div className="phase-track">
                    {phases.map((p, i) => (
                      <div
                        key={p.id}
                        className={`phase-segment ${p.kind} ${i < view.phaseIndex ? "done" : ""} ${i === view.phaseIndex ? "current" : ""}`}
                        style={{
                          flexGrow: Math.max(0.05, p.durationMs / 1000),
                        }}
                        title={`${p.label}: ${formatTime(p.durationMs)}`}
                      />
                    ))}
                  </div>
                  <div className="timeline-legend">
                    <span>
                      <i className="legend-circle active" /> Current:{" "}
                      {view.status === "completed"
                        ? "Complete"
                        : labelForKind[view.phase?.kind ?? "countdown"]}
                    </span>
                    <span>
                      Phase {view.phaseIndex + 1} / {phases.length}
                    </span>
                  </div>
                  <div className="phase-pills">
                    {phases
                      .slice(
                        Math.max(0, view.phaseIndex - 1),
                        Math.min(phases.length, view.phaseIndex + 4),
                      )
                      .map((p) => (
                        <span
                          key={p.id}
                          className={`phase-pill ${p.id === view.phase?.id ? "active" : ""}`}
                        >
                          {p.label} <small>{formatTime(p.durationMs)}</small>
                        </span>
                      ))}
                  </div>
                </div>
              )}
            </section>
            <section className="tip-card card">
              <span className="tip-icon">
                <AudioLines size={21} />
              </span>
              <h2>Stay in your flow.</h2>
              <p>
                Accurate, local-first timers. Your settings stay in this
                browser. Your time stays yours.
              </p>
              <div className="tip-footer">
                <ShieldCheck size={16} /> 100% browser-based
              </div>
            </section>
          </div>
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

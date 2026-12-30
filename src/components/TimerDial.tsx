import {
  Activity,
  CalendarClock,
  Clock3,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import {
  formatTargetDisplay,
  formatTime,
  formatTimestampRemaining,
  type Lap,
  type TimerMode,
  type TimerView,
  type TimestampView,
} from "../domain/timer";

export interface TimerDialProps {
  mode: TimerMode;
  view: TimerView;
  timestampView?: TimestampView;
  timestampLabel?: string;
  laps: readonly Lap[];
  invalidCountdown: boolean;
  onStartPause: () => void;
  onReset: () => void;
  onLap: () => void;
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 142;

export function TimerDial({
  mode,
  view,
  timestampView,
  timestampLabel,
  laps,
  invalidCountdown,
  onStartPause,
  onReset,
  onLap,
}: TimerDialProps) {
  const isTimestamp = mode === "timestamp" && timestampView !== undefined;
  const activeStatus = isTimestamp ? timestampView.status : view.status;
  const displayMs =
    mode === "stopwatch" ? view.elapsedMs : (view.phaseRemainingMs ?? 0);
  const display = isTimestamp
    ? formatTimestampRemaining(timestampView.remainingMs)
    : formatTime(displayMs, mode === "stopwatch" ? "centiseconds" : "seconds");
  const hasDays = isTimestamp && timestampView.breakdown.days > 0;
  const phaseLabel = isTimestamp
    ? timestampView.status === "completed"
      ? "TARGET REACHED"
      : (timestampLabel?.trim() || "TARGET TIMESTAMP").toUpperCase()
    : view.status === "completed"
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
  const phaseProgress = isTimestamp
    ? timestampView.progress
    : mode === "stopwatch"
      ? view.progress
      : view.phaseProgress;

  const stats: { label: string; value: string; icon: typeof Timer }[] =
    isTimestamp
      ? [
          {
            label: "Days left",
            value: String(timestampView.breakdown.days),
            icon: CalendarClock,
          },
          {
            label: "Total hours",
            value: `${timestampView.breakdown.totalHours.toLocaleString("en-US")}h`,
            icon: Clock3,
          },
          {
            label: "Target",
            value: timestampView.valid
              ? formatTargetDisplay(timestampView.targetIso)
              : "—",
            icon: Activity,
          },
        ]
      : mode === "stopwatch"
        ? [
            {
              label: "Laps captured",
              value: String(laps.length).padStart(2, "0"),
              icon: Flag,
            },
            {
              label: "Last split",
              value: laps.length
                ? formatTime(laps[laps.length - 1].lapMs, "centiseconds")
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

  const caption = isTimestamp
    ? !timestampView.valid
      ? "CHOOSE A TARGET DATE & TIME"
      : timestampView.status === "completed"
        ? "The moment has arrived."
        : hasDays
          ? "DAYS · HOURS · MINUTES · SECONDS"
          : "HOURS · MINUTES · SECONDS"
    : view.status === "completed"
      ? "Nicely done. Ready for another?"
      : mode === "stopwatch"
        ? view.elapsedMs >= 3_600_000
          ? "HOURS · MINUTES · SECONDS · CS"
          : "MINUTES · SECONDS · CENTISECONDS"
        : `ROUND ${view.phase?.round ?? 1} OF ${view.phase?.rounds ?? 1}`;

  return (
    <section className="timer-card card" aria-label="Timer workspace">
      <div className="card-topline">
        <span className="tiny-label">
          <span className={`state-dot ${activeStatus}`} />
          {activeStatus.toUpperCase()}
        </span>
        <span className="tiny-label">
          {isTimestamp
            ? "WALL CLOCK"
            : mode === "stopwatch"
              ? "HIGH PRECISION"
              : "AUTO-ADVANCE"}
        </span>
      </div>
      <div className="dial-container">
        <svg
          className="timer-ring"
          viewBox="0 0 340 340"
          role="img"
          aria-label={
            isTimestamp
              ? `Minute progress ${Math.floor(phaseProgress * 100)} percent`
              : `Progress ${Math.round(phaseProgress * 100)} percent`
          }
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
            className={`ring-progress ${isTimestamp ? "no-transition" : ""}`}
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={RING_CIRCUMFERENCE * (1 - phaseProgress)}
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
            title={phaseLabel}
          >
            {phaseLabel}
          </span>
          <div
            role="timer"
            className={`clock-display ${mode === "stopwatch" ? "with-fractions" : ""} ${hasDays ? "with-days" : ""}`}
            aria-label={`${display} on timer`}
          >
            {display}
          </div>
          <span className="dial-caption">{caption}</span>
        </div>
      </div>
      <div className="timer-actions">
        {isTimestamp ? (
          <div className="timestamp-status-pill" aria-live="polite">
            <span className={`state-dot ${activeStatus}`} />
            <span>
              {!timestampView.valid
                ? "Select a valid target date and time"
                : timestampView.status === "completed"
                  ? "Target timestamp reached"
                  : "Live countdown synced to local wall clock"}
            </span>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="action-secondary"
              onClick={onReset}
              title="Reset (R)"
            >
              <RotateCcw size={19} />
              <span>Reset</span>
            </button>
            <button
              type="button"
              className="action-primary"
              onClick={onStartPause}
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
              onClick={onLap}
              title="Record lap (L)"
            >
              <Flag size={19} />
              <span>Lap</span>
            </button>
          </>
        )}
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
  );
}

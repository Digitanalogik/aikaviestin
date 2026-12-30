import { AudioLines, Download, Flag, ShieldCheck } from "lucide-react";
import {
  formatTime,
  type Lap,
  type Phase,
  type TimerMode,
  type TimerView,
} from "../domain/timer";
import { PHASE_KIND_LABELS } from "../modes";

export interface SessionTimelineProps {
  mode: TimerMode;
  view: TimerView;
  phases: readonly Phase[];
  laps: readonly Lap[];
  onExportLaps: () => void;
}

export function SessionTimeline({
  mode,
  view,
  phases,
  laps,
  onExportLaps,
}: SessionTimelineProps) {
  return (
    <div className="below-grid">
      <section className="timeline-card card">
        <div className="bottom-section-title">
          <div>
            <h2>{mode === "stopwatch" ? "Lap history" : "Session timeline"}</h2>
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
              disabled={!laps.length}
              onClick={onExportLaps}
            >
              <Download size={16} /> Export CSV
            </button>
          ) : (
            <span className="tiny-label">{phases.length} PHASES</span>
          )}
        </div>
        {mode === "stopwatch" ? (
          laps.length ? (
            <div className="laps-list">
              <div className="laps-header">
                <span>Lap</span>
                <span>Split</span>
                <span>Total</span>
              </div>
              {[...laps]
                .reverse()
                .slice(0, 100)
                .map((lap) => (
                  <div className="lap-row" key={lap.number}>
                    <strong>#{String(lap.number).padStart(2, "0")}</strong>
                    <span>{formatTime(lap.lapMs, "centiseconds")}</span>
                    <span>{formatTime(lap.elapsedMs, "centiseconds")}</span>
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
              {phases.map((phase, index) => (
                <div
                  key={phase.id}
                  className={`phase-segment ${phase.kind} ${index < view.phaseIndex ? "done" : ""} ${index === view.phaseIndex ? "current" : ""}`}
                  style={{
                    flexGrow: Math.max(0.05, phase.durationMs / 1000),
                  }}
                  title={`${phase.label}: ${formatTime(phase.durationMs)}`}
                />
              ))}
            </div>
            <div className="timeline-legend">
              <span>
                <i className="legend-circle active" /> Current:{" "}
                {view.status === "completed"
                  ? "Complete"
                  : PHASE_KIND_LABELS[view.phase?.kind ?? "countdown"]}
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
                .map((phase) => (
                  <span
                    key={phase.id}
                    className={`phase-pill ${phase.id === view.phase?.id ? "active" : ""}`}
                  >
                    {phase.label} <small>{formatTime(phase.durationMs)}</small>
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
          Accurate, local-first timers. Your settings stay in this browser. Your
          time stays yours.
        </p>
        <div className="tip-footer">
          <ShieldCheck size={16} /> 100% browser-based
        </div>
      </section>
    </div>
  );
}

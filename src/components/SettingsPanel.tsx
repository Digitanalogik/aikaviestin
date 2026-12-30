import { useId, useState } from "react";
import { CalendarClock, Check, Clock3, Flag, Settings2 } from "lucide-react";
import {
  formatOffsetLocalDateTime,
  formatTime,
  nextChristmasTarget,
  nextNewYearTarget,
  parseLocalTimestamp,
  toDateTimeLocalValue,
  type TimerMode,
  type TimerSettings,
  type TimestampView,
} from "../domain/timer";
import { NumberSetting } from "./NumberSetting";

export interface SettingsPanelProps {
  mode: TimerMode;
  settings: TimerSettings;
  locked: boolean;
  invalidCountdown: boolean;
  phaseTimeTotal: number | null;
  timestampView?: TimestampView;
  onTimestampDraftInvalidChange?: (invalid: boolean) => void;
  onUpdateModeConfig: <M extends Exclude<TimerMode, "stopwatch">>(
    key: M,
    patch: Partial<TimerSettings[M]>,
  ) => void;
}

export function SettingsPanel({
  mode,
  settings,
  locked,
  invalidCountdown,
  phaseTimeTotal,
  timestampView,
  onTimestampDraftInvalidChange,
  onUpdateModeConfig,
}: SettingsPanelProps) {
  const eventLabelId = useId();
  const targetInputId = useId();
  const [targetDraftState, setTargetDraftState] = useState<{
    syncedIso: string;
    draft: string | null;
  }>(() => ({ syncedIso: settings.timestamp.targetIso, draft: null }));

  let targetDraft = targetDraftState.draft;
  if (targetDraftState.syncedIso !== settings.timestamp.targetIso) {
    targetDraft = null;
    setTargetDraftState({
      syncedIso: settings.timestamp.targetIso,
      draft: null,
    });
  }

  const targetInputValue =
    targetDraft ?? toDateTimeLocalValue(settings.timestamp.targetIso);
  const draftInvalid =
    targetDraft !== null && parseLocalTimestamp(targetDraft) === null;

  const localTimeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Local time";

  function applyQuickTarget(
    preset: "newYear" | "christmas" | "plusHour",
  ): void {
    const now = Date.now();
    setTargetDraftState({
      syncedIso: settings.timestamp.targetIso,
      draft: null,
    });
    onTimestampDraftInvalidChange?.(false);
    if (preset === "newYear") {
      onUpdateModeConfig("timestamp", nextNewYearTarget(now));
    } else if (preset === "christmas") {
      onUpdateModeConfig("timestamp", nextChristmasTarget(now));
    } else {
      onUpdateModeConfig("timestamp", {
        targetIso: formatOffsetLocalDateTime(now + 3_600_000),
        label: "In 1 hour",
      });
    }
  }

  function handleTargetInputChange(raw: string): void {
    if (parseLocalTimestamp(raw) !== null) {
      setTargetDraftState({ syncedIso: raw, draft: null });
      onTimestampDraftInvalidChange?.(false);
      onUpdateModeConfig("timestamp", { targetIso: raw });
    } else {
      setTargetDraftState({
        syncedIso: settings.timestamp.targetIso,
        draft: raw,
      });
      onTimestampDraftInvalidChange?.(true);
    }
  }

  return (
    <section className="settings-card card">
      <div className="section-heading">
        <div className="section-heading-left">
          <span className="heading-icon">
            <Settings2 size={19} />
          </span>
          <div>
            <h2>Configuration</h2>
            <p>
              {mode === "timestamp"
                ? "Pick any future date & time"
                : "Dial in your session"}
            </p>
          </div>
        </div>
        {locked && <span className="locked-label">RESET TO EDIT</span>}
      </div>
      <div className="settings-body">
        {mode === "stopwatch" && (
          <div className="simple-message">
            <span className="simple-message-icon">
              <Flag size={22} />
            </span>
            <h3>Ready when you are.</h3>
            <p>
              Your stopwatch is set for unlimited time. Record laps as you go,
              then export your splits to CSV.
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
              onChange={(v) => onUpdateModeConfig("countdown", { minutes: v })}
            />
            <NumberSetting
              label="Seconds"
              min={0}
              max={59}
              unit="sec"
              value={settings.countdown.seconds}
              disabled={locked}
              onChange={(v) => onUpdateModeConfig("countdown", { seconds: v })}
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
                onUpdateModeConfig("pomodoro", { focusMinutes: v })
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
                onUpdateModeConfig("pomodoro", { shortBreakMinutes: v })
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
                onUpdateModeConfig("pomodoro", { longBreakMinutes: v })
              }
            />
            <NumberSetting
              label="Focus rounds"
              min={1}
              max={12}
              unit="×"
              value={settings.pomodoro.rounds}
              disabled={locked}
              onChange={(v) => onUpdateModeConfig("pomodoro", { rounds: v })}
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
                onUpdateModeConfig("intervals", { prepareSeconds: v })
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
                onUpdateModeConfig("intervals", { workSeconds: v })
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
                onUpdateModeConfig("intervals", { restSeconds: v })
              }
            />
            <NumberSetting
              label="Rounds"
              min={1}
              max={50}
              unit="×"
              value={settings.intervals.rounds}
              disabled={locked}
              onChange={(v) => onUpdateModeConfig("intervals", { rounds: v })}
            />
          </div>
        )}
        {mode === "timestamp" && (
          <div className="timestamp-fields">
            <div className="setting-field">
              <label htmlFor={eventLabelId} className="setting-label">
                Event name
              </label>
              <input
                id={eventLabelId}
                type="text"
                className="text-input"
                maxLength={40}
                placeholder="e.g. New Year 2027"
                value={settings.timestamp.label}
                onChange={(e) =>
                  onUpdateModeConfig("timestamp", { label: e.target.value })
                }
              />
            </div>
            <div className="setting-field">
              <label htmlFor={targetInputId} className="setting-label">
                Target date &amp; time
              </label>
              <input
                id={targetInputId}
                type="datetime-local"
                step="1"
                className="text-input datetime-input"
                value={targetInputValue}
                onChange={(e) => handleTargetInputChange(e.target.value)}
              />
            </div>
            <div
              className="quick-targets"
              role="group"
              aria-label="Quick targets"
            >
              <button
                type="button"
                className="quick-target-btn"
                onClick={() => applyQuickTarget("newYear")}
              >
                Next New Year
              </button>
              <button
                type="button"
                className="quick-target-btn"
                onClick={() => applyQuickTarget("christmas")}
              >
                Next Christmas
              </button>
              <button
                type="button"
                className="quick-target-btn"
                onClick={() => applyQuickTarget("plusHour")}
              >
                +1 hour
              </button>
            </div>
            {(draftInvalid || (timestampView && !timestampView.valid)) && (
              <p role="alert" className="validation-text">
                Choose a valid target date and time.
              </p>
            )}
            {!draftInvalid &&
              timestampView &&
              timestampView.valid &&
              timestampView.status === "completed" && (
                <p role="status" className="validation-text">
                  This timestamp is in the past or has already arrived.
                </p>
              )}
            <div className="duration-summary">
              <CalendarClock size={17} />
              <span>Timezone</span>
              <strong>{localTimeZone}</strong>
            </div>
          </div>
        )}
        {invalidCountdown && (
          <p role="alert" className="validation-text">
            Set at least 1 second to start.
          </p>
        )}
        {mode !== "stopwatch" && mode !== "timestamp" && (
          <div className="duration-summary">
            <Clock3 size={17} />
            <span>Total session</span>
            <strong>{formatTime(phaseTimeTotal ?? 0)}</strong>
          </div>
        )}
      </div>
    </section>
  );
}

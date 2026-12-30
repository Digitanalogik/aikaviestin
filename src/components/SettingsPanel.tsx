import { Check, Clock3, Flag, Settings2 } from "lucide-react";
import {
  formatTime,
  type TimerMode,
  type TimerSettings,
} from "../domain/timer";
import { NumberSetting } from "./NumberSetting";

export interface SettingsPanelProps {
  mode: TimerMode;
  settings: TimerSettings;
  locked: boolean;
  invalidCountdown: boolean;
  phaseTimeTotal: number | null;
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
  onUpdateModeConfig,
}: SettingsPanelProps) {
  return (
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
  );
}

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Calendar, Clock, Maximize2, Minimize2, Sun } from "lucide-react";
import {
  formatTimeZoneLabel,
  type ClockView,
  type TimerSettings,
} from "../domain/timer";
import { decideUnframed } from "./clockLayout";

export interface ClockScreensaverProps {
  clockView: ClockView;
  config: TimerSettings["clock"];
  fullscreen: boolean;
  fullscreenSupported: boolean;
  fullscreenMessage: string | null;
  fullscreenButtonRef?: RefObject<HTMLButtonElement | null>;
  onUpdateConfig: (patch: Partial<TimerSettings["clock"]>) => void;
  onToggleFullscreen: () => void;
}

const CLOCK_RING_RADIUS = 162;
const CLOCK_RING_CIRCUMFERENCE = 2 * Math.PI * CLOCK_RING_RADIUS;
const HOUR_TICKS = Array.from({ length: 12 }, (_, index) => index * 30);
const BASE_ROOT_FONT_PX = 14;

export function ClockScreensaver({
  clockView,
  config,
  fullscreen,
  fullscreenSupported,
  fullscreenMessage,
  fullscreenButtonRef,
  onUpdateConfig,
  onToggleFullscreen,
}: ClockScreensaverProps) {
  const heroRef = useRef<HTMLDivElement | null>(null);
  const [unframed, setUnframed] = useState(false);

  const rawTimeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Local time";
  const fullTimeZone = formatTimeZoneLabel(rawTimeZone, "full");
  const compactTimeZone = formatTimeZoneLabel(rawTimeZone, "compact");

  const ringProgress = config.showSeconds
    ? clockView.secondProgress
    : clockView.dayProgress;
  const dayPercent = Math.floor(clockView.dayProgress * 100);
  const minutePercent = Math.floor(clockView.secondProgress * 100);
  const ringAriaLabel = config.showSeconds
    ? `Current minute ${minutePercent} percent elapsed`
    : `Current day ${dayPercent} percent elapsed`;

  const { showDate, showSeconds, use24Hour } = config;

  useLayoutEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;

    const evaluateFit = () => {
      const style = window.getComputedStyle(hero);
      const heroContentWidth =
        hero.clientWidth -
        (Number.parseFloat(style.paddingLeft) || 0) -
        (Number.parseFloat(style.paddingRight) || 0);
      if (!(heroContentWidth > 0)) return;
      const rootFontSize = Number.parseFloat(
        window.getComputedStyle(document.documentElement).fontSize,
      );
      const textZoom =
        Number.isFinite(rootFontSize) && rootFontSize > 0
          ? rootFontSize / BASE_ROOT_FONT_PX
          : 1;
      const input = {
        heroContentWidth,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        textZoom,
        fullscreen,
        showSeconds,
        use24Hour,
        showDate,
      };
      // Functional update + layout-independent inputs + hysteresis converge in at most two steps.
      setUnframed((previous) => decideUnframed(input, previous));
    };

    evaluateFit();
    window.addEventListener("resize", evaluateFit);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(evaluateFit);
    observer?.observe(hero);
    return () => {
      window.removeEventListener("resize", evaluateFit);
      observer?.disconnect();
    };
  }, [fullscreen, showDate, showSeconds, use24Hour]);

  const fullscreenUnavailableNote =
    !fullscreen && !fullscreenSupported
      ? "Fullscreen is unavailable in this browser."
      : null;
  const statusNotice = fullscreenMessage ?? fullscreenUnavailableNote;

  return (
    <section
      className={`clock-stage ${fullscreen ? "clock-stage-fullscreen" : "card"}`}
      aria-label="Wall clock screensaver"
    >
      {!fullscreen && (
        <div className="card-topline">
          <span className="tiny-label">
            <span className="state-dot running" />
            LIVE WALL CLOCK
          </span>
          <span className="tiny-label clock-tz-meta" title={rawTimeZone}>
            {fullTimeZone} · {clockView.utcOffset}
          </span>
        </div>
      )}

      <div className="clock-hero" ref={heroRef}>
        <div
          className={`clock-dial-container ${unframed ? "clock-dial-unframed" : ""}`}
        >
          {!unframed && (
            <svg
              className="timer-ring"
              viewBox="0 0 380 380"
              role="img"
              aria-label={ringAriaLabel}
            >
              <circle
                cx="190"
                cy="190"
                r={CLOCK_RING_RADIUS}
                className="ring-track"
                fill="none"
                strokeWidth="6"
              />
              <circle
                cx="190"
                cy="190"
                r={CLOCK_RING_RADIUS}
                className="ring-progress no-transition"
                fill="none"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={CLOCK_RING_CIRCUMFERENCE}
                strokeDashoffset={CLOCK_RING_CIRCUMFERENCE * (1 - ringProgress)}
                transform="rotate(-90 190 190)"
              />
              {HOUR_TICKS.map((deg) => {
                const major = deg % 90 === 0;
                return (
                  <circle
                    key={deg}
                    cx="190"
                    cy="14"
                    r={major ? 3 : 1.9}
                    fill={major ? "#7a95ab" : "#3a4f61"}
                    transform={`rotate(${deg} 190 190)`}
                  />
                );
              })}
            </svg>
          )}

          <div className="clock-dial-content">
            <span
              className="dial-kicker"
              title={fullscreen ? rawTimeZone : undefined}
            >
              {fullscreen ? compactTimeZone.toUpperCase() : "CURRENT TIME"}
            </span>
            <time
              dateTime={clockView.isoDateTime}
              className={`clock-hero-time ${!config.showSeconds ? "compact-digits" : ""}`}
            >
              <span className="clock-digits">{clockView.formattedTime}</span>
              {clockView.period && (
                <>
                  {" "}
                  <span className="clock-period">{clockView.period}</span>
                </>
              )}
            </time>
            {config.showDate && (
              <span className="clock-hero-date">{clockView.formattedDate}</span>
            )}
          </div>
        </div>

        <div
          className={`clock-controls ${fullscreen ? "clock-controls-ambient" : ""}`}
          role="group"
          aria-label="Clock display options"
        >
          <button
            type="button"
            className={`clock-toggle-btn ${config.use24Hour ? "active" : ""}`}
            aria-pressed={config.use24Hour}
            onClick={() => onUpdateConfig({ use24Hour: !config.use24Hour })}
          >
            24-hour
          </button>
          <button
            type="button"
            className={`clock-toggle-btn ${config.showSeconds ? "active" : ""}`}
            aria-pressed={config.showSeconds}
            onClick={() => onUpdateConfig({ showSeconds: !config.showSeconds })}
          >
            Seconds
          </button>
          <button
            type="button"
            className={`clock-toggle-btn ${config.showDate ? "active" : ""}`}
            aria-pressed={config.showDate}
            onClick={() => onUpdateConfig({ showDate: !config.showDate })}
          >
            Date
          </button>
          <button
            ref={fullscreenButtonRef}
            type="button"
            className="clock-screensaver-btn"
            onClick={onToggleFullscreen}
          >
            {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{fullscreen ? "Exit screensaver" : "Screensaver"}</span>
          </button>
        </div>

        <p className="clock-status-note" role="status" aria-live="polite">
          {statusNotice}
        </p>
      </div>

      {!fullscreen && (
        <div className="stats-bar clock-stats-bar">
          <div className="stat">
            <span className="stat-label">
              <Calendar size={14} />
              ISO Week
            </span>
            <strong>Week {clockView.weekNumber}</strong>
          </div>
          <div className="stat">
            <span className="stat-label">
              <Clock size={14} />
              Day of year
            </span>
            <strong>
              {clockView.dayOfYear} / {clockView.daysInYear}
            </strong>
          </div>
          <div className="stat">
            <span className="stat-label">
              <Sun size={14} />
              Day elapsed
            </span>
            <strong>{dayPercent}%</strong>
          </div>
        </div>
      )}
    </section>
  );
}

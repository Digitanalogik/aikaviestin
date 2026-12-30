import { useEffect, useState } from "react";
import { viewClock, type ClockView, type TimerSettings } from "../domain/timer";

interface ClockSampleState {
  active: boolean;
  showSeconds: boolean;
  nowEpochMs: number;
}

export function useClock(
  active: boolean,
  config: TimerSettings["clock"],
): ClockView {
  const showSeconds = config.showSeconds;
  const [sampleState, setSampleState] = useState<ClockSampleState>(() => ({
    active,
    showSeconds,
    nowEpochMs: Date.now(),
  }));

  // Re-sample synchronously whenever activation or the update granularity changes,
  // so a stale sample (e.g. from before midnight) is never shown for a whole minute.
  let effectiveNow = sampleState.nowEpochMs;
  if (
    sampleState.active !== active ||
    sampleState.showSeconds !== showSeconds
  ) {
    effectiveNow = Date.now();
    setSampleState({ active, showSeconds, nowEpochMs: effectiveNow });
  }

  useEffect(() => {
    if (!active) return;

    let timerId: number | null = null;
    const stepMs = showSeconds ? 250 : 60_000;

    const scheduleNext = (now: number) => {
      if (timerId !== null) window.clearTimeout(timerId);
      const remainder = ((now % stepMs) + stepMs) % stepMs;
      const delay = remainder === 0 ? stepMs : stepMs - remainder;
      timerId = window.setTimeout(tick, delay);
    };

    const tick = () => {
      const now = Date.now();
      setSampleState((prev) =>
        prev.active ? { ...prev, nowEpochMs: now } : prev,
      );
      scheduleNext(now);
    };

    // Sample once on (re)scheduling as well, covering any gap between render and effect.
    tick();

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [active, showSeconds]);

  return viewClock(effectiveNow, config);
}

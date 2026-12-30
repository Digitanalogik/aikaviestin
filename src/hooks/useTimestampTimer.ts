import { useEffect, useState } from "react";
import { viewTimestamp, type TimestampView } from "../domain/timer";

interface TimestampClockState {
  active: boolean;
  targetIso: string;
  nowEpochMs: number;
}

export function useTimestampTimer(
  active: boolean,
  targetIso: string,
): TimestampView {
  const [clockState, setClockState] = useState<TimestampClockState>(() => ({
    active,
    targetIso,
    nowEpochMs: Date.now(),
  }));

  let effectiveNow = clockState.nowEpochMs;
  if (
    clockState.active !== active ||
    (active && clockState.targetIso !== targetIso)
  ) {
    effectiveNow = Date.now();
    setClockState({ active, targetIso, nowEpochMs: effectiveNow });
  }

  const view = viewTimestamp(targetIso, effectiveNow);
  const shouldTick = active && view.status === "running";

  useEffect(() => {
    if (!shouldTick) return;
    const sample = () =>
      setClockState((prev) =>
        prev.active && prev.targetIso === targetIso
          ? { ...prev, nowEpochMs: Date.now() }
          : prev,
      );
    const id = window.setInterval(sample, 250);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") sample();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [shouldTick, targetIso]);

  return view;
}

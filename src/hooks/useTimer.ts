import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildPhases,
  newSession,
  pauseSession,
  recordLap,
  settleSession,
  startSession,
  viewTimer,
  type TimerMode,
  type TimerSettings,
} from "../domain/timer";

export function useTimer(mode: TimerMode, settings: TimerSettings) {
  const phases = useMemo(() => buildPhases(mode, settings), [mode, settings]);
  const [session, setSession] = useState(newSession);
  const [now, setNow] = useState(() => performance.now());
  const planRef = useRef(phases);
  planRef.current = phases;

  useEffect(() => {
    setSession(newSession());
    setNow(performance.now());
  }, [mode, phases]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const instant = performance.now();
      setNow(instant);
      setSession((s) => settleSession(s, instant, planRef.current));
    }, 40);
    return () => clearInterval(id);
  }, []);

  const view = viewTimer(session, now, phases);
  const startPause = useCallback(() => {
    const instant = performance.now();
    setNow(instant);
    setSession((s) =>
      s.status === "running"
        ? pauseSession(s, instant, planRef.current)
        : startSession(s, instant),
    );
  }, []);
  const reset = useCallback(() => {
    setSession(newSession());
    setNow(performance.now());
  }, []);
  const lap = useCallback(() => {
    const instant = performance.now();
    setNow(instant);
    setSession((s) => recordLap(s, instant));
  }, []);

  return { view, session, phases, startPause, reset, lap };
}

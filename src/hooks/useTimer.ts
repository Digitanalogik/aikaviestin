import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildPhases,
  newSession,
  pauseSession,
  recordLap,
  settleSession,
  startSession,
  totalDuration,
  viewTimer,
  type Phase,
  type TimerMode,
  type TimerSession,
  type TimerSettings,
} from "../domain/timer";

function buildPlanKey(mode: TimerMode, phases: readonly Phase[]): string {
  return `${mode}:${phases.map((p) => `${p.id}:${p.durationMs}`).join("|")}`;
}

export function useTimer(mode: TimerMode, settings: TimerSettings) {
  const phases = useMemo(() => buildPhases(mode, settings), [mode, settings]);
  const planKey = useMemo(() => buildPlanKey(mode, phases), [mode, phases]);

  const [sessionState, setSessionState] = useState<{
    planKey: string;
    session: TimerSession;
  }>(() => ({ planKey, session: newSession() }));
  const [now, setNow] = useState(() => performance.now());

  let activeSession = sessionState.session;
  let activeNow = now;
  if (sessionState.planKey !== planKey) {
    activeSession = newSession();
    activeNow = performance.now();
    setSessionState({ planKey, session: activeSession });
    setNow(activeNow);
  }

  const planRef = useRef(phases);
  planRef.current = phases;
  const planKeyRef = useRef(planKey);
  planKeyRef.current = planKey;

  const isRunning = activeSession.status === "running";

  useEffect(() => {
    if (!isRunning) return;

    const sample = () => {
      const instant = performance.now();
      setNow(instant);
      setSessionState((prev) => {
        if (prev.planKey !== planKeyRef.current) return prev;
        const settled = settleSession(prev.session, instant, planRef.current);
        return settled === prev.session
          ? prev
          : { planKey: prev.planKey, session: settled };
      });
    };

    const id = window.setInterval(sample, 40);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") sample();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [isRunning]);

  const view = viewTimer(activeSession, activeNow, phases);

  const startPause = useCallback(() => {
    const currentPhases = planRef.current;
    if (currentPhases.length > 0 && totalDuration(currentPhases) === 0) {
      return;
    }
    const instant = performance.now();
    setNow(instant);
    setSessionState((prev) => {
      const next =
        prev.session.status === "running"
          ? pauseSession(prev.session, instant, currentPhases)
          : startSession(prev.session, instant);
      return next === prev.session
        ? prev
        : { planKey: prev.planKey, session: next };
    });
  }, []);

  const reset = useCallback(() => {
    setSessionState({ planKey: planKeyRef.current, session: newSession() });
    setNow(performance.now());
  }, []);

  const lap = useCallback(() => {
    const instant = performance.now();
    setNow(instant);
    setSessionState((prev) => {
      const next = recordLap(prev.session, instant);
      return next === prev.session
        ? prev
        : { planKey: prev.planKey, session: next };
    });
  }, []);

  return { view, session: activeSession, phases, startPause, reset, lap };
}

/** Pure timer domain: milliseconds internally, no React/DOM dependencies. */
export type TimerMode = "stopwatch" | "countdown" | "pomodoro" | "intervals";
export type TimerStatus = "idle" | "running" | "paused" | "completed";
export type PhaseKind =
  | "countdown"
  | "focus"
  | "shortBreak"
  | "longBreak"
  | "prepare"
  | "work"
  | "rest";

export interface TimerSettings {
  countdown: { minutes: number; seconds: number };
  pomodoro: {
    focusMinutes: number;
    shortBreakMinutes: number;
    longBreakMinutes: number;
    rounds: number;
  };
  intervals: {
    prepareSeconds: number;
    workSeconds: number;
    restSeconds: number;
    rounds: number;
  };
}

export interface Phase {
  id: string;
  kind: PhaseKind;
  label: string;
  durationMs: number;
  round: number;
  rounds: number;
}

export interface Lap {
  number: number;
  elapsedMs: number;
  lapMs: number;
}

export interface TimerSession {
  status: TimerStatus;
  elapsedBeforeRunMs: number;
  startedAtMs: number | null;
  laps: Lap[];
}

export interface TimerView {
  status: TimerStatus;
  elapsedMs: number;
  totalMs: number | null;
  remainingMs: number | null;
  progress: number;
  phase: Phase | null;
  phaseIndex: number;
  phaseElapsedMs: number;
  phaseRemainingMs: number | null;
  phaseProgress: number;
  phaseCount: number;
}

export const DEFAULT_SETTINGS: TimerSettings = {
  countdown: { minutes: 5, seconds: 0 },
  pomodoro: {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    rounds: 4,
  },
  intervals: {
    prepareSeconds: 10,
    workSeconds: 40,
    restSeconds: 20,
    rounds: 8,
  },
};

export const newSession = (): TimerSession => ({
  status: "idle",
  elapsedBeforeRunMs: 0,
  startedAtMs: null,
  laps: [],
});
const ms = (seconds: number): number => seconds * 1000;
const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, n));

export function buildPhases(mode: TimerMode, settings: TimerSettings): Phase[] {
  if (mode === "stopwatch") return [];
  if (mode === "countdown") {
    const { minutes, seconds } = settings.countdown;
    return [
      {
        id: "countdown",
        kind: "countdown",
        label: "Countdown",
        durationMs: ms(minutes * 60 + seconds),
        round: 1,
        rounds: 1,
      },
    ];
  }
  if (mode === "pomodoro") {
    const { focusMinutes, shortBreakMinutes, longBreakMinutes, rounds } =
      settings.pomodoro;
    const phases: Phase[] = [];
    for (let round = 1; round <= rounds; round++) {
      phases.push({
        id: `focus-${round}`,
        kind: "focus",
        label: "Deep focus",
        durationMs: ms(focusMinutes * 60),
        round,
        rounds,
      });
      phases.push({
        id: `break-${round}`,
        kind: round === rounds ? "longBreak" : "shortBreak",
        label: round === rounds ? "Long break" : "Short break",
        durationMs: ms(
          (round === rounds ? longBreakMinutes : shortBreakMinutes) * 60,
        ),
        round,
        rounds,
      });
    }
    return phases;
  }
  const { prepareSeconds, workSeconds, restSeconds, rounds } =
    settings.intervals;
  const phases: Phase[] = [];
  if (prepareSeconds > 0)
    phases.push({
      id: "prepare",
      kind: "prepare",
      label: "Get ready",
      durationMs: ms(prepareSeconds),
      round: 0,
      rounds,
    });
  for (let round = 1; round <= rounds; round++) {
    phases.push({
      id: `work-${round}`,
      kind: "work",
      label: "Work",
      durationMs: ms(workSeconds),
      round,
      rounds,
    });
    if (round < rounds)
      phases.push({
        id: `rest-${round}`,
        kind: "rest",
        label: "Recover",
        durationMs: ms(restSeconds),
        round,
        rounds,
      });
  }
  return phases;
}

export function totalDuration(phases: Phase[]): number {
  return phases.reduce((sum, phase) => sum + phase.durationMs, 0);
}

export function rawElapsed(session: TimerSession, nowMs: number): number {
  if (session.status !== "running" || session.startedAtMs === null)
    return session.elapsedBeforeRunMs;
  return session.elapsedBeforeRunMs + Math.max(0, nowMs - session.startedAtMs);
}

export function viewTimer(
  session: TimerSession,
  nowMs: number,
  phases: Phase[],
): TimerView {
  const isStopwatch = phases.length === 0;
  const totalMs = isStopwatch ? null : totalDuration(phases);
  const elapsedMs =
    totalMs === null
      ? rawElapsed(session, nowMs)
      : clamp(rawElapsed(session, nowMs), 0, totalMs);
  const completed =
    totalMs !== null && elapsedMs >= totalMs && session.status !== "idle";
  const status = completed ? "completed" : session.status;

  if (isStopwatch) {
    return {
      status,
      elapsedMs,
      totalMs: null,
      remainingMs: null,
      progress: (elapsedMs % 60000) / 60000,
      phase: null,
      phaseIndex: 0,
      phaseElapsedMs: elapsedMs,
      phaseRemainingMs: null,
      phaseProgress: (elapsedMs % 60000) / 60000,
      phaseCount: 0,
    };
  }

  const finiteTotalMs = totalMs ?? 0;

  if (completed) {
    const last = phases[phases.length - 1];
    return {
      status,
      elapsedMs,
      totalMs,
      remainingMs: 0,
      progress: 1,
      phase: last,
      phaseIndex: phases.length - 1,
      phaseElapsedMs: last.durationMs,
      phaseRemainingMs: 0,
      phaseProgress: 1,
      phaseCount: phases.length,
    };
  }

  let start = 0;
  for (let index = 0; index < phases.length; index++) {
    const phase = phases[index];
    const end = start + phase.durationMs;
    if (elapsedMs < end || index === phases.length - 1) {
      const phaseElapsedMs = clamp(elapsedMs - start, 0, phase.durationMs);
      return {
        status,
        elapsedMs,
        totalMs,
        remainingMs: Math.max(0, finiteTotalMs - elapsedMs),
        progress: finiteTotalMs > 0 ? elapsedMs / finiteTotalMs : 1,
        phase,
        phaseIndex: index,
        phaseElapsedMs,
        phaseRemainingMs: phase.durationMs - phaseElapsedMs,
        phaseProgress:
          phase.durationMs > 0 ? phaseElapsedMs / phase.durationMs : 1,
        phaseCount: phases.length,
      };
    }
    start = end;
  }
  throw new Error("Invalid timer plan");
}

export function startSession(
  session: TimerSession,
  nowMs: number,
): TimerSession {
  if (session.status === "running" || session.status === "completed")
    return session;
  return { ...session, status: "running", startedAtMs: nowMs };
}

export function pauseSession(
  session: TimerSession,
  nowMs: number,
  phases: Phase[],
): TimerSession {
  if (session.status !== "running") return session;
  const view = viewTimer(session, nowMs, phases);
  return {
    ...session,
    status: view.status === "completed" ? "completed" : "paused",
    elapsedBeforeRunMs: view.elapsedMs,
    startedAtMs: null,
  };
}

export function settleSession(
  session: TimerSession,
  nowMs: number,
  phases: Phase[],
): TimerSession {
  if (session.status !== "running" || phases.length === 0) return session;
  const view = viewTimer(session, nowMs, phases);
  if (view.status !== "completed") return session;
  return {
    ...session,
    status: "completed",
    elapsedBeforeRunMs: view.elapsedMs,
    startedAtMs: null,
  };
}

export function recordLap(session: TimerSession, nowMs: number): TimerSession {
  if (session.status !== "running") return session;
  const elapsedMs = rawElapsed(session, nowMs);
  const previous = session.laps.at(-1)?.elapsedMs ?? 0;
  return {
    ...session,
    laps: [
      ...session.laps,
      {
        number: session.laps.length + 1,
        elapsedMs,
        lapMs: elapsedMs - previous,
      },
    ],
  };
}

export function formatTime(
  msValue: number,
  precision: "centiseconds" | "seconds" = "seconds",
): string {
  const msSafe = Math.max(0, Math.floor(msValue));
  const totalSeconds =
    precision === "centiseconds"
      ? Math.floor(msSafe / 10) / 100
      : Math.ceil(msSafe / 1000);
  const wholeSeconds = Math.floor(totalSeconds);
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const seconds = wholeSeconds % 60;
  const pad = (value: number): string => String(value).padStart(2, "0");
  const prefix =
    hours > 0
      ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(minutes)}:${pad(seconds)}`;
  return precision === "centiseconds"
    ? `${prefix}.${pad(Math.floor((msSafe % 1000) / 10))}`
    : prefix;
}

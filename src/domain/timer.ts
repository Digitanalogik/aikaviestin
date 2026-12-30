/** Pure timer domain: milliseconds internally, no React/DOM dependencies. */
export type TimerMode =
  "clock" | "stopwatch" | "countdown" | "pomodoro" | "intervals" | "timestamp";
export type TimerStatus = "idle" | "running" | "paused" | "completed";
export type PhaseKind =
  | "countdown"
  | "focus"
  | "shortBreak"
  | "longBreak"
  | "prepare"
  | "work"
  | "rest"
  | "timestamp";

export interface TimerSettings {
  clock: {
    use24Hour: boolean;
    showSeconds: boolean;
    showDate: boolean;
  };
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
  timestamp: {
    targetIso: string;
    label: string;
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
  clock: {
    use24Hour: true,
    showSeconds: true,
    showDate: true,
  },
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
  timestamp: {
    targetIso: "2027-01-01T00:00",
    label: "New Year 2027",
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
  if (mode === "clock" || mode === "stopwatch" || mode === "timestamp")
    return [];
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

export interface TimestampBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
  totalHours: number;
}

export interface TimestampView {
  status: "idle" | "running" | "completed";
  valid: boolean;
  targetIso: string;
  targetEpochMs: number | null;
  remainingMs: number;
  progress: number;
  breakdown: TimestampBreakdown;
}

const LOCAL_TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:(Z)|([+-])(\d{2}):(\d{2}))?$/;

function isValidCalendarDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): boolean {
  const probe = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    !Number.isNaN(probe.getTime()) &&
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day &&
    probe.getUTCHours() === hour &&
    probe.getUTCMinutes() === minute &&
    probe.getUTCSeconds() === second
  );
}

/**
 * Parse a target timestamp into epoch ms:
 * - Floating local `YYYY-MM-DDTHH:mm` or `YYYY-MM-DDTHH:mm:ss` (interpreted in local TZ)
 * - Offset-qualified `YYYY-MM-DDTHH:mm:ss±HH:MM` or `Z` (unambiguous across DST rollbacks)
 */
export function parseLocalTimestamp(targetIso: string): number | null {
  const match = LOCAL_TIMESTAMP_RE.exec(targetIso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  if (!isValidCalendarDate(year, month, day, hour, minute, second)) {
    return null;
  }

  const isUtc = match[7] === "Z";
  const offsetSign = match[8];
  if (isUtc || offsetSign) {
    const offsetHours = offsetSign ? Number(match[9]) : 0;
    const offsetMinutes = offsetSign ? Number(match[10]) : 0;
    if (offsetHours > 23 || offsetMinutes > 59) return null;
    const offsetTotalMinutes =
      (offsetHours * 60 + offsetMinutes) * (offsetSign === "-" ? -1 : 1);
    const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);
    return utcMs - offsetTotalMinutes * 60_000;
  }

  const date = new Date(year, month - 1, day, hour, minute, second, 0);
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute ||
    date.getSeconds() !== second
  ) {
    return null;
  }
  return date.getTime();
}

export function formatLocalDateTimeInput(epochMs: number): string {
  const date = new Date(epochMs);
  const pad = (v: number): string => String(v).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** Format an absolute epoch ms as local date-time with seconds and UTC offset (DST-safe). */
export function formatOffsetLocalDateTime(epochMs: number): string {
  const date = new Date(epochMs);
  const pad = (v: number): string => String(v).padStart(2, "0");
  const base = formatLocalDateTimeInput(epochMs);
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absOffset = Math.abs(offsetMinutes);
  const offHours = Math.floor(absOffset / 60);
  const offMins = absOffset % 60;
  return `${base}${sign}${pad(offHours)}:${pad(offMins)}`;
}

/** Convert a stored target timestamp (floating or offset-qualified) for `<input type="datetime-local">`. */
export function toDateTimeLocalValue(targetIso: string): string {
  const parsed = parseLocalTimestamp(targetIso);
  if (parsed === null) return targetIso;
  const trimmed = targetIso.trim();
  if (/(?:Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    return formatLocalDateTimeInput(parsed);
  }
  return trimmed;
}

/** Format a stored target timestamp cleanly for display (`YYYY-MM-DD HH:mm` or `HH:mm:ss`). */
export function formatTargetDisplay(targetIso: string): string {
  const localVal = toDateTimeLocalValue(targetIso);
  return localVal.replace("T", " ");
}

export function nextNewYearTarget(nowEpochMs: number): {
  targetIso: string;
  label: string;
} {
  const nextYear = new Date(nowEpochMs).getFullYear() + 1;
  return {
    targetIso: `${nextYear}-01-01T00:00`,
    label: `New Year ${nextYear}`,
  };
}

export function nextChristmasTarget(nowEpochMs: number): {
  targetIso: string;
  label: string;
} {
  const nowDate = new Date(nowEpochMs);
  const year = nowDate.getFullYear();
  const thisYearChristmas = new Date(year, 11, 25, 0, 0, 0, 0).getTime();
  const targetYear = nowEpochMs < thisYearChristmas ? year : year + 1;
  return {
    targetIso: `${targetYear}-12-25T00:00`,
    label: `Christmas ${targetYear}`,
  };
}

export function breakdownRemaining(remainingMs: number): TimestampBreakdown {
  const safeMs = Math.max(0, remainingMs);
  const totalSeconds = Math.ceil(safeMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const totalHours = Math.floor(totalSeconds / 3600);
  return { days, hours, minutes, seconds, totalSeconds, totalHours };
}

export function formatTimestampRemaining(remainingMs: number): string {
  const { days, hours, minutes, seconds } = breakdownRemaining(remainingMs);
  const pad = (v: number): string => String(v).padStart(2, "0");
  const hms = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return days > 0 ? `${days}d ${hms}` : hms;
}

export function viewTimestamp(
  targetIso: string,
  nowEpochMs: number,
): TimestampView {
  const targetEpochMs = parseLocalTimestamp(targetIso);
  if (targetEpochMs === null) {
    return {
      status: "idle",
      valid: false,
      targetIso,
      targetEpochMs: null,
      remainingMs: 0,
      progress: 0,
      breakdown: breakdownRemaining(0),
    };
  }
  const remainingMs = Math.max(0, targetEpochMs - nowEpochMs);
  const completed = remainingMs === 0;
  const breakdown = breakdownRemaining(remainingMs);
  const progress = completed
    ? 1
    : (60000 - (remainingMs % 60000 || 60000)) / 60000;
  return {
    status: completed ? "completed" : "running",
    valid: true,
    targetIso,
    targetEpochMs,
    remainingMs,
    progress,
    breakdown,
  };
}

export interface ClockView {
  hours24: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
  period: "AM" | "PM" | null;
  formattedTime: string;
  formattedDate: string;
  isoDate: string;
  isoDateTime: string;
  weekNumber: number;
  dayOfYear: number;
  daysInYear: number;
  utcOffset: string;
  secondProgress: number;
  dayProgress: number;
}

/** Pure human-friendly formatter for IANA timezone identifiers. */
export function formatTimeZoneLabel(
  timeZone: string,
  style: "compact" | "full" = "full",
): string {
  const cleaned = timeZone.trim();
  if (!cleaned) return "Local time";
  const segments = cleaned
    .split("/")
    .map((part) => part.replace(/_/g, " ").trim())
    .filter(Boolean);
  if (segments.length === 0) return "Local time";
  if (style === "compact" || segments.length === 1) {
    return segments[segments.length - 1];
  }
  return `${segments[0]} / ${segments[segments.length - 1]}`;
}

/** Pure ISO-8601 week number (1..53) computed from a local Date's calendar Y/M/D. */
export function getIsoWeekNumber(date: Date): number {
  const utc = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil(
    ((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
}

/** Pure day-of-year (1..366) and total days in that local calendar year. */
export function getDayOfYear(date: Date): { day: number; totalDays: number } {
  const year = date.getFullYear();
  const startUtc = Date.UTC(year, 0, 1);
  const currentUtc = Date.UTC(year, date.getMonth(), date.getDate());
  const nextYearUtc = Date.UTC(year + 1, 0, 1);
  return {
    day: Math.floor((currentUtc - startUtc) / 86_400_000) + 1,
    totalDays: Math.round((nextYearUtc - startUtc) / 86_400_000),
  };
}

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** Pure wall-clock view derived from explicit `nowEpochMs` (never calls `Date.now()`). */
export function viewClock(
  nowEpochMs: number,
  config: TimerSettings["clock"],
): ClockView {
  const date = new Date(nowEpochMs);
  const pad = (v: number): string => String(v).padStart(2, "0");

  const hours24 = date.getHours();
  const minutes = date.getMinutes();
  const seconds = date.getSeconds();
  const milliseconds = date.getMilliseconds();

  const period: "AM" | "PM" | null = config.use24Hour
    ? null
    : hours24 >= 12
      ? "PM"
      : "AM";
  const displayHour = config.use24Hour ? hours24 : hours24 % 12 || 12;
  const formattedTime = config.showSeconds
    ? `${pad(displayHour)}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(displayHour)}:${pad(minutes)}`;

  const year = date.getFullYear();
  const monthIdx = date.getMonth();
  const dayOfMonth = date.getDate();
  const formattedDate = `${WEEKDAYS[date.getDay()]}, ${dayOfMonth} ${MONTHS[monthIdx]} ${year}`;
  const isoDate = `${year}-${pad(monthIdx + 1)}-${pad(dayOfMonth)}`;
  const isoTime = config.showSeconds
    ? `${pad(hours24)}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(hours24)}:${pad(minutes)}`;
  const isoDateTime = `${isoDate}T${isoTime}`;

  const offsetMinutes = -date.getTimezoneOffset();
  const offsetSign = offsetMinutes >= 0 ? "+" : "-";
  const absOffset = Math.abs(offsetMinutes);
  const utcOffset = `UTC${offsetSign}${pad(Math.floor(absOffset / 60))}:${pad(absOffset % 60)}`;

  const weekNumber = getIsoWeekNumber(date);
  const { day: dayOfYear, totalDays: daysInYear } = getDayOfYear(date);

  const secondProgress = (seconds * 1000 + milliseconds) / 60_000;
  const dayStartMs = new Date(year, monthIdx, dayOfMonth).getTime();
  const dayEndMs = new Date(year, monthIdx, dayOfMonth + 1).getTime();
  const dayDurationMs = Math.max(1, dayEndMs - dayStartMs);
  const dayProgress = clamp((nowEpochMs - dayStartMs) / dayDurationMs, 0, 1);

  return {
    hours24,
    minutes,
    seconds,
    milliseconds,
    period,
    formattedTime,
    formattedDate,
    isoDate,
    isoDateTime,
    weekNumber,
    dayOfYear,
    daysInYear,
    utcOffset,
    secondProgress,
    dayProgress,
  };
}

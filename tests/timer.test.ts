import { describe, expect, it } from "vitest";
import {
  buildPhases,
  DEFAULT_SETTINGS,
  formatTime,
  newSession,
  pauseSession,
  rawElapsed,
  recordLap,
  settleSession,
  startSession,
  totalDuration,
  viewTimer,
  type TimerSettings,
} from "../src/domain/timer";

const defaults = (): TimerSettings => structuredClone(DEFAULT_SETTINGS);

describe("timer state transitions", () => {
  it("starts, pauses and resumes without counting the pause", () => {
    const phases = buildPhases("stopwatch", defaults());
    const running = startSession(newSession(), 1000);
    expect(rawElapsed(running, 3250)).toBe(2250);
    const paused = pauseSession(running, 3250, phases);
    expect(paused.status).toBe("paused");
    expect(rawElapsed(paused, 55000)).toBe(2250);
    const resumed = startSession(paused, 56000);
    expect(rawElapsed(resumed, 56750)).toBe(3000);
    expect(formatTime(rawElapsed(resumed, 56750), "centiseconds")).toBe(
      "00:03.00",
    );
  });

  it("records lap times only while running", () => {
    const idle = newSession();
    expect(recordLap(idle, 1000)).toBe(idle);
    const started = startSession(idle, 1000);
    const lap1 = recordLap(started, 2250);
    const lap2 = recordLap(lap1, 3900);
    expect(lap1.laps[0]).toEqual({ number: 1, elapsedMs: 1250, lapMs: 1250 });
    expect(lap2.laps[1]).toEqual({ number: 2, elapsedMs: 2900, lapMs: 1650 });
  });

  it("does not restart a completed session", () => {
    const plan = buildPhases("countdown", defaults());
    const ended = settleSession(startSession(newSession(), 0), 500000, plan);
    expect(ended.status).toBe("completed");
    expect(startSession(ended, 600000)).toBe(ended);
  });
});

describe("phase plan construction", () => {
  it("has a countdown with the requested duration", () => {
    const cfg = defaults();
    cfg.countdown = { minutes: 1, seconds: 30 };
    const plan = buildPhases("countdown", cfg);
    expect(plan).toHaveLength(1);
    expect(totalDuration(plan)).toBe(90000);
  });

  it("finishes a Pomodoro with a long break after the last focus", () => {
    const plan = buildPhases("pomodoro", defaults());
    expect(plan.map((x) => x.kind)).toEqual([
      "focus",
      "shortBreak",
      "focus",
      "shortBreak",
      "focus",
      "shortBreak",
      "focus",
      "longBreak",
    ]);
    expect(totalDuration(plan)).toBe((4 * 25 + 3 * 5 + 15) * 60000);
  });

  it("does not insert a rest after the final interval", () => {
    const plan = buildPhases("intervals", defaults());
    expect(plan).toHaveLength(16);
    expect(plan[0].kind).toBe("prepare");
    expect(plan.at(-1)?.kind).toBe("work");
    expect(totalDuration(plan)).toBe(470000);
  });
});

describe("clock correctness and boundary behavior", () => {
  it("uses an exact phase boundary to select the next phase", () => {
    const plan = buildPhases("intervals", defaults());
    const started = startSession(newSession(), 100);
    expect(viewTimer(started, 100 + 9999, plan).phase?.kind).toBe("prepare");
    expect(viewTimer(started, 100 + 10000, plan).phase?.kind).toBe("work");
    expect(viewTimer(started, 100 + 50000, plan).phase?.kind).toBe("rest");
  });

  it("catches up after a background tab delay spanning multiple phases", () => {
    const plan = buildPhases("intervals", defaults());
    const started = startSession(newSession(), 100);
    const view = viewTimer(started, 100 + 95000, plan);
    expect(view.phase?.id).toBe("work-2");
    expect(view.phaseElapsedMs).toBe(25000);
    expect(view.status).toBe("running");
  });

  it("clamps to completion and never displays a negative countdown", () => {
    const cfg = defaults();
    cfg.countdown = { minutes: 0, seconds: 2 };
    const plan = buildPhases("countdown", cfg);
    const started = startSession(newSession(), 1000);
    const atEnd = viewTimer(started, 3000, plan);
    expect(atEnd.status).toBe("completed");
    expect(atEnd.remainingMs).toBe(0);
    expect(viewTimer(started, 9999999, plan).remainingMs).toBe(0);
    const ended = settleSession(started, 9999999, plan);
    expect(ended.startedAtMs).toBeNull();
    expect(ended.elapsedBeforeRunMs).toBe(2000);
  });

  it("ceil-rounds countdown display and floor-rounds stopwatch display", () => {
    expect(formatTime(1001)).toBe("00:02");
    expect(formatTime(999)).toBe("00:01");
    expect(formatTime(12349, "centiseconds")).toBe("00:12.34");
    expect(formatTime(3600000)).toBe("01:00:00");
  });
});

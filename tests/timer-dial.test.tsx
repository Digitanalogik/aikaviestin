import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import {
  buildPhases,
  DEFAULT_SETTINGS,
  newSession,
  startSession,
  viewTimer,
} from "../src/domain/timer";
import { TimerDial } from "../src/components/TimerDial";

beforeEach(() => {
  cleanup();
});

describe("TimerDial captions and semantics (F-08)", () => {
  it("shows centisecond caption under 1 hour and hour caption at 1 hour+", () => {
    const started = startSession(newSession(), 0);
    const underOneHour = viewTimer(started, 65_430, []);

    const { rerender } = render(
      <TimerDial
        mode="stopwatch"
        view={underOneHour}
        laps={[]}
        invalidCountdown={false}
        onStartPause={() => {}}
        onReset={() => {}}
        onLap={() => {}}
      />,
    );

    expect(screen.getByRole("timer").textContent).toBe("01:05.43");
    expect(screen.getByText("MINUTES · SECONDS · CENTISECONDS")).toBeTruthy();

    const overOneHour = viewTimer(started, 3_600_000, []);
    rerender(
      <TimerDial
        mode="stopwatch"
        view={overOneHour}
        laps={[]}
        invalidCountdown={false}
        onStartPause={() => {}}
        onReset={() => {}}
        onLap={() => {}}
      />,
    );

    expect(screen.getByRole("timer").textContent).toBe("01:00:00.00");
    expect(screen.getByText("HOURS · MINUTES · SECONDS · CS")).toBeTruthy();
  });

  it("shows round caption in phased modes and completion caption when done", () => {
    const phases = buildPhases("pomodoro", DEFAULT_SETTINGS);
    const idleView = viewTimer(newSession(), 0, phases);

    const { rerender } = render(
      <TimerDial
        mode="pomodoro"
        view={idleView}
        laps={[]}
        invalidCountdown={false}
        onStartPause={() => {}}
        onReset={() => {}}
        onLap={() => {}}
      />,
    );
    expect(screen.getByText("ROUND 1 OF 4")).toBeTruthy();

    const doneView = viewTimer(
      startSession(newSession(), 0),
      99_999_999,
      phases,
    );
    rerender(
      <TimerDial
        mode="pomodoro"
        view={doneView}
        laps={[]}
        invalidCountdown={false}
        onStartPause={() => {}}
        onReset={() => {}}
        onLap={() => {}}
      />,
    );
    expect(screen.getByText("Nicely done. Ready for another?")).toBeTruthy();
  });
});

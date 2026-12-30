import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  DEFAULT_SETTINGS,
  type TimerMode,
  type TimerSettings,
} from "../src/domain/timer";
import { useTimer } from "../src/hooks/useTimer";

const defaults = (): TimerSettings => structuredClone(DEFAULT_SETTINGS);

describe("useTimer derived reset and running-only loop (F-04, F-07)", () => {
  let now = 1000;

  beforeEach(() => {
    now = 1000;
    vi.useFakeTimers();
    vi.spyOn(performance, "now").mockImplementation(() => now);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("does not run intervals while idle, paused, or completed", () => {
    const setIntervalSpy = vi.spyOn(window, "setInterval");
    const cfg = defaults();
    cfg.countdown = { minutes: 0, seconds: 1 };

    const { result } = renderHook(() => useTimer("countdown", cfg));
    expect(setIntervalSpy).not.toHaveBeenCalled();

    act(() => {
      result.current.startPause();
    });
    expect(result.current.view.status).toBe("running");
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    act(() => {
      now += 400;
      result.current.startPause();
    });
    expect(result.current.view.status).toBe("paused");
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      result.current.startPause();
    });
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      now += 1000;
      vi.advanceTimersByTime(40);
    });
    expect(result.current.view.status).toBe("completed");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("resets synchronously on mode or active plan change without a stale completed frame", () => {
    const observedStatuses: string[] = [];
    const cfg10 = defaults();
    cfg10.countdown = { minutes: 10, seconds: 0 };
    const cfg5 = defaults();
    cfg5.countdown = { minutes: 5, seconds: 0 };

    const { result, rerender } = renderHook(
      ({ mode, settings }: { mode: TimerMode; settings: TimerSettings }) => {
        const hook = useTimer(mode, settings);
        observedStatuses.push(`${mode}:${hook.view.status}`);
        return hook;
      },
      { initialProps: { mode: "countdown" as TimerMode, settings: cfg10 } },
    );

    act(() => {
      result.current.startPause();
    });
    act(() => {
      now += 6 * 60_000;
      result.current.startPause();
    });
    expect(result.current.view.status).toBe("paused");
    observedStatuses.length = 0;

    rerender({ mode: "countdown", settings: cfg5 });
    expect(observedStatuses).not.toContain("countdown:completed");
    expect(result.current.view.status).toBe("idle");
    expect(result.current.view.elapsedMs).toBe(0);
  });

  it("does not reset a running timer when an unrelated mode setting changes", () => {
    const cfg1 = defaults();
    const cfg2 = defaults();
    cfg2.pomodoro.focusMinutes = 50;

    const { result, rerender } = renderHook(
      ({ settings }: { settings: TimerSettings }) =>
        useTimer("stopwatch", settings),
      { initialProps: { settings: cfg1 } },
    );

    act(() => {
      result.current.startPause();
    });
    act(() => {
      now += 2500;
      vi.advanceTimersByTime(40);
    });
    expect(result.current.view.status).toBe("running");

    rerender({ settings: cfg2 });
    expect(result.current.view.status).toBe("running");
    expect(result.current.view.elapsedMs).toBe(2500);
  });

  it("ignores startPause when countdown total duration is zero", () => {
    const cfg = defaults();
    cfg.countdown = { minutes: 0, seconds: 0 };
    const { result } = renderHook(() => useTimer("countdown", cfg));

    act(() => {
      result.current.startPause();
    });
    expect(result.current.view.status).toBe("idle");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("settles multi-phase catch-up immediately on visibilitychange", () => {
    const cfg = defaults();
    const { result } = renderHook(() => useTimer("intervals", cfg));

    act(() => {
      result.current.startPause();
    });

    act(() => {
      now += 95_000;
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current.view.phase?.id).toBe("work-2");
    expect(result.current.view.phaseElapsedMs).toBe(25_000);
  });
});

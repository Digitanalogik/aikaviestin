import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  DEFAULT_SETTINGS,
  formatTimeZoneLabel,
  getDayOfYear,
  getIsoWeekNumber,
  viewClock,
} from "../src/domain/timer";
import { useClock } from "../src/hooks/useClock";

describe("wall clock pure domain", () => {
  it("formats 24h and 12h clock views with 24-hour machine-readable isoDateTime", () => {
    const morning = new Date(2026, 11, 30, 4, 36, 50, 500).getTime();
    const view24 = viewClock(morning, {
      use24Hour: true,
      showSeconds: true,
      showDate: true,
    });
    expect(view24.formattedTime).toBe("04:36:50");
    expect(view24.isoDateTime).toBe("2026-12-30T04:36:50");
    expect(view24.period).toBeNull();
    expect(view24.isoDate).toBe("2026-12-30");
    expect(view24.formattedDate).toBe("Wednesday, 30 December 2026");
    expect(view24.secondProgress).toBeCloseTo(50.5 / 60, 5);

    const view24NoSec = viewClock(morning, {
      use24Hour: true,
      showSeconds: false,
      showDate: false,
    });
    expect(view24NoSec.formattedTime).toBe("04:36");
    expect(view24NoSec.isoDateTime).toBe("2026-12-30T04:36");

    const midnight = new Date(2027, 0, 1, 0, 5, 9, 0).getTime();
    const view12Midnight = viewClock(midnight, {
      use24Hour: false,
      showSeconds: true,
      showDate: true,
    });
    expect(view12Midnight.formattedTime).toBe("12:05:09");
    expect(view12Midnight.isoDateTime).toBe("2027-01-01T00:05:09");
    expect(view12Midnight.period).toBe("AM");

    const noon = new Date(2027, 0, 1, 12, 0, 0, 0).getTime();
    const view12Noon = viewClock(noon, {
      use24Hour: false,
      showSeconds: true,
      showDate: true,
    });
    expect(view12Noon.formattedTime).toBe("12:00:00");
    expect(view12Noon.isoDateTime).toBe("2027-01-01T12:00:00");
    expect(view12Noon.period).toBe("PM");
    expect(view12Noon.dayProgress).toBe(0.5);

    const evening = new Date(2027, 0, 1, 16, 45, 0, 0).getTime();
    const view12Evening = viewClock(evening, {
      use24Hour: false,
      showSeconds: false,
      showDate: true,
    });
    expect(view12Evening.formattedTime).toBe("04:45");
    expect(view12Evening.isoDateTime).toBe("2027-01-01T16:45");
    expect(view12Evening.period).toBe("PM");

    const lateNight = new Date(2027, 0, 1, 23, 52, 48, 0).getTime();
    const viewLate = viewClock(lateNight, {
      use24Hour: false,
      showSeconds: true,
      showDate: true,
    });
    expect(viewLate.isoDateTime).toBe("2027-01-01T23:52:48");
    expect(Math.floor(viewLate.dayProgress * 100)).toBe(99);
  });

  it("computes dayProgress monotonically from actual local midnight boundaries", () => {
    // Check across every local month boundary including potential DST days in the host timezone
    const sampleDays = [
      new Date(2027, 2, 28),
      new Date(2027, 9, 31),
      new Date(2027, 2, 14),
      new Date(2027, 10, 7),
    ];
    for (const day of sampleDays) {
      const start = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
      ).getTime();
      const end = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate() + 1,
      ).getTime();
      let prevProgress = -1;
      for (let t = start; t < end; t += 1_800_000) {
        const current = viewClock(t, DEFAULT_SETTINGS.clock).dayProgress;
        expect(current).toBeGreaterThan(prevProgress);
        expect(current).toBeLessThan(1);
        prevProgress = current;
      }
      const midPoint = start + (end - start) / 2;
      expect(
        viewClock(midPoint, DEFAULT_SETTINGS.clock).dayProgress,
      ).toBeCloseTo(0.5, 6);
    }
  });

  it("computes ISO week numbers, day-of-year, and friendly timezone labels accurately", () => {
    expect(getIsoWeekNumber(new Date(2026, 11, 30))).toBe(53);
    expect(getIsoWeekNumber(new Date(2027, 0, 4))).toBe(1);
    expect(getDayOfYear(new Date(2026, 11, 30))).toEqual({
      day: 364,
      totalDays: 365,
    });
    expect(getDayOfYear(new Date(2028, 11, 31))).toEqual({
      day: 366,
      totalDays: 366,
    });

    expect(formatTimeZoneLabel("Europe/Helsinki", "full")).toBe(
      "Europe / Helsinki",
    );
    expect(formatTimeZoneLabel("Europe/Helsinki", "compact")).toBe("Helsinki");
    expect(formatTimeZoneLabel("America/Argentina/Buenos_Aires", "full")).toBe(
      "America / Buenos Aires",
    );
    expect(formatTimeZoneLabel("UTC", "full")).toBe("UTC");
    expect(formatTimeZoneLabel("", "full")).toBe("Local time");
  });
});

describe("useClock hook lifecycle", () => {
  let now = new Date(2026, 11, 30, 4, 36, 50, 0).getTime();

  beforeEach(() => {
    now = new Date(2026, 11, 30, 4, 36, 50, 0).getTime();
    vi.useFakeTimers();
    vi.spyOn(Date, "now").mockImplementation(() => now);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("only runs timers while active, aligns to exact boundaries, and refreshes synchronously", () => {
    const observed: string[] = [];
    const { rerender } = renderHook(
      ({ active }: { active: boolean }) => {
        const view = useClock(active, DEFAULT_SETTINGS.clock);
        if (active) observed.push(view.formattedTime);
        return view;
      },
      { initialProps: { active: false } },
    );

    expect(vi.getTimerCount()).toBe(0);

    // Activate 10 ms before the next second boundary
    now = new Date(2026, 11, 30, 4, 40, 12, 990).getTime();
    rerender({ active: true });
    expect(vi.getTimerCount()).toBe(1);
    expect(observed.length).toBeGreaterThan(0);
    expect(observed.every((t) => t === "04:40:12")).toBe(true);

    act(() => {
      now = new Date(2026, 11, 30, 4, 40, 13, 0).getTime();
      vi.advanceTimersByTime(10);
    });
    expect(observed.at(-1)).toBe("04:40:13");

    rerender({ active: false });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("aligns to exact minute boundaries when seconds are disabled", () => {
    now = new Date(2026, 11, 30, 4, 36, 59, 990).getTime();
    const { result } = renderHook(() =>
      useClock(true, {
        use24Hour: true,
        showSeconds: false,
        showDate: true,
      }),
    );
    expect(result.current.formattedTime).toBe("04:36");

    act(() => {
      now = new Date(2026, 11, 30, 4, 37, 0, 0).getTime();
      vi.advanceTimersByTime(10);
    });
    expect(result.current.formattedTime).toBe("04:37");
  });

  it("re-samples immediately when Seconds is toggled across midnight", () => {
    now = new Date(2026, 11, 31, 23, 59, 59, 900).getTime();
    const { result, rerender } = renderHook(
      ({ showSeconds }: { showSeconds: boolean }) =>
        useClock(true, { use24Hour: true, showSeconds, showDate: true }),
      { initialProps: { showSeconds: true } },
    );
    expect(result.current.formattedTime).toBe("23:59:59");

    now = new Date(2027, 0, 1, 0, 0, 0, 100).getTime();
    rerender({ showSeconds: false });
    expect(result.current.formattedTime).toBe("00:00");
    expect(result.current.isoDate).toBe("2027-01-01");
  });

  it("refreshes immediately on visibilitychange while active", () => {
    const { result } = renderHook(() => useClock(true, DEFAULT_SETTINGS.clock));
    expect(result.current.formattedTime).toBe("04:36:50");

    act(() => {
      now = new Date(2026, 11, 30, 5, 0, 0, 0).getTime();
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current.formattedTime).toBe("05:00:00");
  });
});

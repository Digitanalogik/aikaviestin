import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  breakdownRemaining,
  formatLocalDateTimeInput,
  formatOffsetLocalDateTime,
  formatTargetDisplay,
  formatTimestampRemaining,
  nextChristmasTarget,
  nextNewYearTarget,
  parseLocalTimestamp,
  viewTimestamp,
} from "../src/domain/timer";
import { useTimestampTimer } from "../src/hooks/useTimestampTimer";

describe("timestamp countdown pure domain", () => {
  it("parses valid local and offset-qualified timestamps and rejects invalid dates", () => {
    const parsed = parseLocalTimestamp("2027-01-01T00:00");
    expect(parsed).toBe(new Date(2027, 0, 1, 0, 0, 0, 0).getTime());
    expect(parseLocalTimestamp("2027-01-01T00:00:30")).toBe(
      new Date(2027, 0, 1, 0, 0, 30, 0).getTime(),
    );
    expect(parseLocalTimestamp("2027-02-30T00:00")).toBeNull();
    expect(parseLocalTimestamp("2027-02-30T00:00:00+02:00")).toBeNull();
    expect(parseLocalTimestamp("2027-10-31T03:30:00+25:00")).toBeNull();
    expect(parseLocalTimestamp("")).toBeNull();
    expect(parseLocalTimestamp("not-a-date")).toBeNull();
  });

  it("preserves exact seconds and disambiguates DST fall-back rollback instants", () => {
    const startSec = new Date(2026, 11, 30, 12, 34, 59, 0).getTime();
    const plusOneHourIso = formatOffsetLocalDateTime(startSec + 3_600_000);
    const viewAfterStart = viewTimestamp(plusOneHourIso, startSec);
    expect(viewAfterStart.remainingMs).toBe(3_600_000);
    expect(formatTimestampRemaining(viewAfterStart.remainingMs)).toBe(
      "01:00:00",
    );
    expect(formatTargetDisplay(plusOneHourIso)).toMatch(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:59$/,
    );

    // Autumn DST rollback in Helsinki: first 03:30 (+03:00) to second 03:30 (+02:00) is exactly 1 hour
    const first0330 = parseLocalTimestamp("2027-10-31T03:30:00+03:00")!;
    const second0330Iso = "2027-10-31T03:30:00+02:00";
    const dstView = viewTimestamp(second0330Iso, first0330);
    expect(dstView.status).toBe("running");
    expect(dstView.remainingMs).toBe(3_600_000);
    expect(formatTimestampRemaining(dstView.remainingMs)).toBe("01:00:00");
  });

  it("handles year rollover boundaries, multi-day breakdown, and non-negative clamping", () => {
    const targetIso = "2027-01-01T00:00";
    const targetMs = parseLocalTimestamp(targetIso)!;

    const beforeMidnight = viewTimestamp(targetIso, targetMs - 500);
    expect(beforeMidnight.status).toBe("running");
    expect(formatTimestampRemaining(beforeMidnight.remainingMs)).toBe(
      "00:00:01",
    );

    const atMidnight = viewTimestamp(targetIso, targetMs);
    expect(atMidnight.status).toBe("completed");
    expect(atMidnight.remainingMs).toBe(0);
    expect(formatTimestampRemaining(atMidnight.remainingMs)).toBe("00:00:00");

    const afterMidnight = viewTimestamp(targetIso, targetMs + 60_000);
    expect(afterMidnight.status).toBe("completed");
    expect(afterMidnight.remainingMs).toBe(0);

    const multiDay = breakdownRemaining(
      (359 * 86400 + 19 * 3600 + 47 * 60 + 12) * 1000,
    );
    expect(multiDay.days).toBe(359);
    expect(multiDay.hours).toBe(19);
    expect(multiDay.minutes).toBe(47);
    expect(multiDay.seconds).toBe(12);
    expect(
      formatTimestampRemaining((359 * 86400 + 19 * 3600 + 47 * 60 + 12) * 1000),
    ).toBe("359d 19:47:12");
  });

  it("computes Next New Year and Next Christmas targets deterministically", () => {
    const dec30_2026 = new Date(2026, 11, 30, 4, 15, 30, 0).getTime();
    expect(nextNewYearTarget(dec30_2026)).toEqual({
      targetIso: "2027-01-01T00:00",
      label: "New Year 2027",
    });
    expect(nextChristmasTarget(dec30_2026)).toEqual({
      targetIso: "2027-12-25T00:00",
      label: "Christmas 2027",
    });

    const dec01_2027 = new Date(2027, 11, 1, 9, 0, 0, 0).getTime();
    expect(nextChristmasTarget(dec01_2027)).toEqual({
      targetIso: "2027-12-25T00:00",
      label: "Christmas 2027",
    });
    expect(formatLocalDateTimeInput(dec30_2026)).toBe("2026-12-30T04:15:30");
  });

  it("returns idle and valid=false for malformed target strings", () => {
    const view = viewTimestamp("invalid", 1000);
    expect(view.valid).toBe(false);
    expect(view.status).toBe("idle");
    expect(view.remainingMs).toBe(0);
  });
});

describe("useTimestampTimer hook lifecycle", () => {
  const targetIso = "2027-01-01T00:00";
  const targetMs = parseLocalTimestamp(targetIso)!;
  let now = targetMs - 5000;

  beforeEach(() => {
    now = targetMs - 5000;
    vi.useFakeTimers();
    vi.spyOn(Date, "now").mockImplementation(() => now);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("ticks only while active and running, stopping automatically at completion", () => {
    const { result, rerender } = renderHook(
      ({ active }: { active: boolean }) => useTimestampTimer(active, targetIso),
      { initialProps: { active: false } },
    );

    expect(vi.getTimerCount()).toBe(0);

    rerender({ active: true });
    expect(result.current.status).toBe("running");
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      now = targetMs;
      vi.advanceTimersByTime(250);
    });
    expect(result.current.status).toBe("completed");
    expect(result.current.remainingMs).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("samples wall clock synchronously on reactivation and target swap (no stale running frame)", () => {
    const observed: string[] = [];
    const { rerender } = renderHook(
      ({ active, iso }: { active: boolean; iso: string }) => {
        const view = useTimestampTimer(active, iso);
        if (active) observed.push(`${iso}:${view.status}`);
        return view;
      },
      { initialProps: { active: true, iso: targetIso } },
    );

    expect(observed).toEqual([`${targetIso}:running`]);

    // Switch away, let target expire while inactive, then return
    rerender({ active: false, iso: targetIso });
    now = targetMs + 10_000;
    observed.length = 0;

    rerender({ active: true, iso: targetIso });
    expect(observed.length).toBeGreaterThan(0);
    expect(observed.every((entry) => entry === `${targetIso}:completed`)).toBe(
      true,
    );

    // Swap from expired target to another past target
    const olderPastIso = "2025-01-01T00:00";
    observed.length = 0;
    rerender({ active: true, iso: olderPastIso });
    expect(observed.length).toBeGreaterThan(0);
    expect(
      observed.every((entry) => entry === `${olderPastIso}:completed`),
    ).toBe(true);
  });

  it("refreshes immediately on visibilitychange while running", () => {
    const { result } = renderHook(() => useTimestampTimer(true, targetIso));
    expect(result.current.breakdown.seconds).toBe(5);

    act(() => {
      now = targetMs - 2000;
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current.breakdown.seconds).toBe(2);
  });
});

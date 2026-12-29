import { describe, expect, it } from "vitest";
import { normalizeSettings } from "../src/domain/storage";

describe("persisted settings normalization", () => {
  it("repairs malformed and out-of-range values", () => {
    const config = normalizeSettings({
      countdown: { minutes: -10, seconds: 12 },
      intervals: { rounds: 5000, workSeconds: 15 },
    });
    expect(config.countdown.minutes).toBe(5);
    expect(config.countdown.seconds).toBe(12);
    expect(config.intervals.rounds).toBe(8);
    expect(config.intervals.workSeconds).toBe(15);
    expect(config.pomodoro.rounds).toBe(4);
  });
});

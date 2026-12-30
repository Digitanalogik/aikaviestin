import { describe, expect, it } from "vitest";
import { formatLapsCsv } from "../src/adapters/csv";

describe("CSV lap formatting", () => {
  it("formats header and floored millisecond splits", () => {
    const csv = formatLapsCsv([
      { number: 1, lapMs: 1250.9, elapsedMs: 1250.9 },
      { number: 2, lapMs: 1649.4, elapsedMs: 2900.3 },
    ]);
    expect(csv).toBe("lap,split_ms,total_ms\n1,1250,1250\n2,1649,2900\n");
  });
});

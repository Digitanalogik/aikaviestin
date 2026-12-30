import { describe, expect, it } from "vitest";
import {
  clockFitRatio,
  decideUnframed,
  proposedFramedDiameter,
  type ClockFitInput,
} from "../src/components/clockLayout";

const base: ClockFitInput = {
  heroContentWidth: 760,
  viewportWidth: 1460,
  viewportHeight: 1014,
  textZoom: 1,
  fullscreen: false,
  showSeconds: true,
  use24Hour: false,
  showDate: true,
};

describe("clock dial fit model", () => {
  it("is a stable fixed point for every layout state, preventing render loops", () => {
    const widths = [120, 180, 240, 300, 360, 500, 760];
    const viewports: [number, number][] = [
      [1460, 1014],
      [812, 375],
      [568, 320],
      [390, 844],
      [320, 568],
      [1024, 600],
      [640, 280],
    ];
    const zooms = [1, 1.1, 1.25, 1.5, 2];
    for (const heroContentWidth of widths) {
      for (const [viewportWidth, viewportHeight] of viewports) {
        for (const textZoom of zooms) {
          for (const fullscreen of [false, true]) {
            for (const showSeconds of [false, true]) {
              for (const use24Hour of [false, true]) {
                const input: ClockFitInput = {
                  ...base,
                  heroContentWidth,
                  viewportWidth,
                  viewportHeight,
                  textZoom,
                  fullscreen,
                  showSeconds,
                  use24Hour,
                };
                for (const start of [false, true]) {
                  const once = decideUnframed(input, start);
                  expect(decideUnframed(input, once)).toBe(once);
                }
              }
            }
          }
        }
      }
    }
  });

  it("keeps the framed dial for ordinary text at common viewports", () => {
    expect(decideUnframed(base, false)).toBe(false);
    const shortLandscape = {
      ...base,
      heroContentWidth: 735,
      viewportWidth: 812,
      viewportHeight: 375,
    };
    expect(proposedFramedDiameter(shortLandscape)).toBe(210);
    expect(decideUnframed(shortLandscape, false)).toBe(false);
    expect(decideUnframed({ ...shortLandscape, fullscreen: true }, false)).toBe(
      false,
    );
  });

  it("falls back to the unframed layout for enlarged text or tiny dials", () => {
    expect(decideUnframed({ ...base, textZoom: 2 }, false)).toBe(true);
    expect(clockFitRatio({ ...base, heroContentWidth: 140 })).toBeGreaterThan(
      1,
    );
    expect(
      decideUnframed(
        { ...base, fullscreen: true, viewportWidth: 640, viewportHeight: 240 },
        false,
      ),
    ).toBe(true);
  });
});

/**
 * Pure, deterministic fit model for the Time dial.
 *
 * The decision depends only on inputs that do not change when the dial switches
 * between framed and unframed layouts (hero content width, viewport size, text
 * zoom, and display options). Measuring the rendered dial instead creates a
 * feedback loop, because the measurement itself changes with the layout.
 */
export interface ClockFitInput {
  heroContentWidth: number;
  viewportWidth: number;
  viewportHeight: number;
  textZoom: number;
  fullscreen: boolean;
  showSeconds: boolean;
  use24Hour: boolean;
  showDate: boolean;
}

/** Dials smaller than this are too cramped to frame the clock legibly. */
export const MIN_FRAMED_DIAMETER = 170;
/** Enter the unframed fallback once the estimate exceeds the available space. */
const ENTER_UNFRAMED_RATIO = 1;
/** Return to the framed dial only with clear headroom (hysteresis). */
const EXIT_UNFRAMED_RATIO = 0.88;

const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, n));

/** Mirrors the `.clock-dial-container` width rules in `timer.css`/`responsive.css`. */
export function proposedFramedDiameter(input: ClockFitInput): number {
  const {
    heroContentWidth: width,
    viewportWidth: vw,
    viewportHeight: vh,
  } = input;
  if (input.fullscreen) {
    return vh <= 460
      ? Math.min(360, 0.84 * vw, width, vh - 96)
      : Math.min(520, 0.88 * vw, width, vh - 110);
  }
  return Math.min(410, width, Math.max(210, vh - 240));
}

/** Ratio of estimated content size to framed space; values above 1 do not fit. */
export function clockFitRatio(input: ClockFitInput): number {
  const diameter = proposedFramedDiameter(input);
  if (!Number.isFinite(diameter) || diameter <= 0) return Infinity;
  const zoom =
    Number.isFinite(input.textZoom) && input.textZoom > 0 ? input.textZoom : 1;

  const font =
    (input.showSeconds
      ? clamp(0.122 * diameter, 20, 64)
      : clamp(0.165 * diameter, 26, 86)) * zoom;
  const digitsEm = input.showSeconds ? 6 * 0.58 + 2 * 0.3 : 4 * 0.58 + 0.3;
  const periodEm = input.use24Hour ? 0 : 0.14 + 0.34 * 1.45;
  const timeWidth = font * (digitsEm + periodEm);

  const availableWidth = Math.max(1, diameter * 0.78 - 12);
  const dateFont = clamp(0.031 * diameter, 10, 14) * zoom;
  const dateWidth = input.showDate ? 28 * 0.55 * dateFont : 0;
  const dateLines = input.showDate
    ? Math.max(1, Math.ceil(dateWidth / availableWidth))
    : 0;
  const height =
    11 * 1.25 * zoom +
    font * 1.05 +
    dateLines * dateFont * 1.3 +
    6 * (input.showDate ? 2 : 1);
  const availableHeight = diameter * 0.62;

  return Math.max(
    timeWidth / availableWidth,
    height / availableHeight,
    MIN_FRAMED_DIAMETER / diameter,
  );
}

/** Stable layout decision: `decide(x, decide(x, s)) === decide(x, s)`. */
export function decideUnframed(
  input: ClockFitInput,
  wasUnframed: boolean,
): boolean {
  const ratio = clockFitRatio(input);
  return wasUnframed
    ? ratio > EXIT_UNFRAMED_RATIO
    : ratio > ENTER_UNFRAMED_RATIO;
}

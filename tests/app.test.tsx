import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import * as audioAdapter from "../src/adapters/audio";
import App from "../src/App";
import { parseLocalTimestamp } from "../src/domain/timer";
import { MODES } from "../src/modes";

beforeEach(() => {
  cleanup();
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Aika Viestin user interactions", () => {
  it("can switch modes, exposes descriptions, and shows their configuration", () => {
    render(<App />);
    const countdownNav = screen.getByRole("button", { name: "Countdown" });
    expect(countdownNav.getAttribute("title")).toBe(
      MODES.countdown.description,
    );
    fireEvent.click(countdownNav);
    const minutesInput = screen.getByLabelText("Minutes");
    expect(minutesInput).toBeTruthy();
    expect(minutesInput.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByLabelText("Seconds")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pomodoro" }));
    expect(screen.getByLabelText("Focus rounds")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Intervals" }));
    expect(screen.getByLabelText("Prepare")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    expect(screen.getByLabelText("Event name")).toBeTruthy();
    expect(screen.getByLabelText("Target date & time")).toBeTruthy();
  });

  it("supports live Timestamp mode with quick holiday targets and countdown breakdown", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    expect(screen.getByText("Countdown breakdown")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next Christmas" }));
    const labelInput = screen.getByLabelText("Event name") as HTMLInputElement;
    const targetInput = screen.getByLabelText(
      "Target date & time",
    ) as HTMLInputElement;
    expect(labelInput.value).toMatch(/^Christmas \d{4}$/);
    expect(targetInput.value).toMatch(/^\d{4}-12-25T00:00$/);

    fireEvent.click(screen.getByRole("button", { name: "Next New Year" }));
    expect(labelInput.value).toMatch(/^New Year \d{4}$/);
    expect(targetInput.value).toMatch(/^\d{4}-01-01T00:00$/);
  });

  it("preserves last valid persisted timestamp and blocks saving presets on invalid draft", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    fireEvent.click(screen.getByRole("button", { name: "Next Christmas" }));

    const targetInput = screen.getByLabelText(
      "Target date & time",
    ) as HTMLInputElement;
    const validChristmasIso = targetInput.value;
    expect(validChristmasIso).toMatch(/^\d{4}-12-25T00:00$/);

    // Clearing the input shows an alert, preserves localStorage, and blocks saving a corrupt preset
    fireEvent.change(targetInput, { target: { value: "" } });
    expect(screen.getByRole("alert").textContent).toContain("valid target");

    const stored = JSON.parse(localStorage.getItem("timer-lab:v1") ?? "{}");
    expect(stored.settings.timestamp.targetIso).toBe(validChristmasIso);

    fireEvent.click(screen.getByRole("button", { name: "Save custom preset" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Preset name" }), {
      target: { value: "Broken Christmas" },
    });
    const saveBtn = screen.getByRole("button", {
      name: "Save",
    }) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
  });

  it("chimes exactly once on live timestamp expiry and stays silent on inactive expiry or past edits", () => {
    const targetIso = "2027-01-01T00:00";
    const targetMs = parseLocalTimestamp(targetIso)!;
    let now = targetMs - 2000;
    vi.useFakeTimers();
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const signalSpy = vi
      .spyOn(audioAdapter, "playPhaseSignal")
      .mockImplementation(() => {});

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    // Switch away to Stopwatch and let the target expire while inactive
    fireEvent.click(screen.getByRole("button", { name: "Stopwatch" }));
    now = targetMs + 5000;
    fireEvent.click(screen.getByRole("button", { name: "Timestamp" }));
    expect(signalSpy).not.toHaveBeenCalled();

    // Replacing an expired target with another past target stays silent
    const targetInput = screen.getByLabelText("Target date & time");
    fireEvent.change(targetInput, { target: { value: "2025-01-01T00:00" } });
    expect(signalSpy).not.toHaveBeenCalled();

    // Genuine live expiry chimes exactly once
    now = targetMs - 1000;
    fireEvent.change(targetInput, { target: { value: targetIso } });
    expect(signalSpy).not.toHaveBeenCalled();

    act(() => {
      now = targetMs;
      vi.advanceTimersByTime(250);
    });
    expect(signalSpy).toHaveBeenCalledTimes(1);
    expect(signalSpy).toHaveBeenCalledWith(true);
  });

  it("disables countdown start and blocks Space when duration is zero", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Countdown" }));
    fireEvent.change(screen.getByLabelText("Minutes"), {
      target: { value: "0" },
    });
    expect(screen.getByRole("alert").textContent).toContain(
      "at least 1 second",
    );
    const startBtn = screen.getByRole("button", {
      name: "Start timer",
    }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(true);

    fireEvent.keyDown(document.body, { code: "Space", key: " " });
    expect(screen.queryByText("SESSION COMPLETE")).toBeNull();

    fireEvent.change(screen.getByLabelText("Seconds"), {
      target: { value: "10" },
    });
    expect(startBtn.disabled).toBe(false);
  });

  it("can save, use, and delete a custom preset", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Save custom preset" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Preset name" }), {
      target: { value: "My stopwatch" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("My stopwatch")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Delete preset My stopwatch" }),
    );
    expect(screen.queryByText("My stopwatch")).toBeNull();
  });

  it("locks presets while running/paused while keeping mode switching and mode-scoped presets", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Pomodoro" }));
    const focusInput = screen.getByLabelText("Focus") as HTMLInputElement;
    fireEvent.focus(focusInput);
    fireEvent.change(focusInput, { target: { value: "50" } });
    fireEvent.blur(focusInput);
    expect(focusInput.value).toBe("50");

    fireEvent.click(screen.getByRole("button", { name: /Quick 5m/i }));
    fireEvent.click(screen.getByRole("button", { name: "Pomodoro" }));
    expect((screen.getByLabelText("Focus") as HTMLInputElement).value).toBe(
      "50",
    );

    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    const quickFiveBtn = screen.getByRole("button", {
      name: /Quick 5m/i,
    }) as HTMLButtonElement;
    expect(quickFiveBtn.disabled).toBe(true);

    // Option B: sidebar mode switching remains available while running
    const stopwatchNav = screen.getByRole("button", {
      name: "Stopwatch",
    }) as HTMLButtonElement;
    expect(stopwatchNav.disabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(quickFiveBtn.disabled).toBe(false);
  });

  it("allows R and L keyboard shortcuts when a button has focus and closes mobile nav on Escape", () => {
    render(<App />);
    const startBtn = screen.getByRole("button", { name: "Start timer" });
    startBtn.focus();
    fireEvent.click(startBtn);

    const pauseBtn = screen.getByRole("button", { name: "Pause" });
    pauseBtn.focus();
    fireEvent.keyDown(pauseBtn, { key: "l" });
    expect(screen.getByText("#01")).toBeTruthy();

    fireEvent.keyDown(pauseBtn, { key: "r" });
    expect(screen.getByRole("button", { name: "Start timer" })).toBeTruthy();
    expect(screen.queryByText("#01")).toBeNull();

    const menuBtn = screen.getByRole("button", { name: "Toggle navigation" });
    expect(menuBtn.getAttribute("aria-expanded")).toBe("false");
    expect(menuBtn.getAttribute("aria-controls")).toBe("sidebar-nav");
    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(menuBtn.getAttribute("aria-expanded")).toBe("false");
  });
});

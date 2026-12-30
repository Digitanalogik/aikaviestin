import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "../src/App";
import { MODES } from "../src/modes";

beforeEach(() => {
  cleanup();
  localStorage.clear();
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

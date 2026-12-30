import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "../src/App";

beforeEach(() => {
  cleanup();
  localStorage.clear();
});

describe("Aika Viestin user interactions", () => {
  it("can switch modes and shows their configuration", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Countdown" }));
    const minutesInput = screen.getByLabelText("Minutes");
    expect(minutesInput).toBeTruthy();
    expect(minutesInput.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByLabelText("Seconds")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pomodoro" }));
    expect(screen.getByLabelText("Focus rounds")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Intervals" }));
    expect(screen.getByLabelText("Prepare")).toBeTruthy();
  });

  it("disables countdown start when duration is zero and shows validation", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Countdown" }));
    fireEvent.change(screen.getByLabelText("Minutes"), {
      target: { value: "0" },
    });
    expect(screen.getByRole("alert").textContent).toContain(
      "at least 1 second",
    );
    expect(
      (screen.getByRole("button", { name: "Start timer" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.change(screen.getByLabelText("Seconds"), {
      target: { value: "10" },
    });
    expect(
      (screen.getByRole("button", { name: "Start timer" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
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
});

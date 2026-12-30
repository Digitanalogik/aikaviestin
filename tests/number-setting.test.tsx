import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NumberSetting } from "../src/components/NumberSetting";

beforeEach(() => {
  cleanup();
});

function ControlledHarness({
  initial = 25,
  min = 1,
  max = 120,
  disabled = false,
  onSpy,
}: {
  initial?: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  onSpy?: (value: number) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <NumberSetting
      label="Focus"
      value={value}
      min={min}
      max={max}
      unit="min"
      disabled={disabled}
      onChange={(next) => {
        setValue(next);
        onSpy?.(next);
      }}
    />
  );
}

describe("NumberSetting editing ergonomics (F-02)", () => {
  it("allows clearing the field to empty and typing a new multi-digit number", () => {
    const spy = vi.fn();
    render(<ControlledHarness initial={25} min={1} max={120} onSpy={spy} />);
    const input = screen.getByLabelText("Focus") as HTMLInputElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });
    expect(input.value).toBe("");
    expect(spy).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "45" } });
    expect(input.value).toBe("45");
    expect(spy).toHaveBeenLastCalledWith(45);

    fireEvent.blur(input);
    expect(input.value).toBe("45");
  });

  it("clamps below min and above max on blur and Enter", () => {
    const spy = vi.fn();
    render(<ControlledHarness initial={25} min={5} max={60} onSpy={spy} />);
    const input = screen.getByLabelText("Focus") as HTMLInputElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "2" } });
    expect(input.value).toBe("2");
    expect(spy).not.toHaveBeenCalled();

    fireEvent.blur(input);
    expect(spy).toHaveBeenLastCalledWith(5);
    expect(input.value).toBe("5");

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "999" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(spy).toHaveBeenLastCalledWith(60);
    expect(input.value).toBe("60");
  });

  it("reverts to the previous valid value when blurred empty", () => {
    const spy = vi.fn();
    render(<ControlledHarness initial={25} min={1} max={120} onSpy={spy} />);
    const input = screen.getByLabelText("Focus") as HTMLInputElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(input.value).toBe("25");
    expect(spy).not.toHaveBeenCalled();
  });

  it("reflects external value updates when unfocused and clears draft when disabled", () => {
    const { rerender } = render(
      <NumberSetting
        label="Focus"
        value={25}
        min={1}
        max={120}
        unit="min"
        disabled={false}
        onChange={() => {}}
      />,
    );
    const input = screen.getByLabelText("Focus") as HTMLInputElement;
    expect(input.value).toBe("25");

    rerender(
      <NumberSetting
        label="Focus"
        value={50}
        min={1}
        max={120}
        unit="min"
        disabled={false}
        onChange={() => {}}
      />,
    );
    expect(input.value).toBe("50");

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });
    expect(input.value).toBe("");

    rerender(
      <NumberSetting
        label="Focus"
        value={50}
        min={1}
        max={120}
        unit="min"
        disabled={true}
        onChange={() => {}}
      />,
    );
    expect(input.value).toBe("50");
  });
});

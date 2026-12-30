import { useId, useState, type KeyboardEvent } from "react";

export interface NumberSettingProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  disabled: boolean;
  onChange: (value: number) => void;
}

export function NumberSetting({
  label,
  value,
  min,
  max,
  unit,
  disabled,
  onChange,
}: NumberSettingProps) {
  const inputId = useId();
  const unitId = useId();
  const [draft, setDraft] = useState<string | null>(null);

  if (disabled && draft !== null) {
    setDraft(null);
  }

  const displayValue = draft ?? String(value);

  function commitDraft(raw: string | null): void {
    setDraft(null);
    if (raw === null || raw.trim() === "") return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.min(max, Math.max(min, Math.floor(parsed)));
    if (clamped !== value) {
      onChange(clamped);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Enter") {
      commitDraft(draft);
    }
  }

  return (
    <div className="setting-field">
      <label htmlFor={inputId} className="setting-label">
        {label}
      </label>
      <span className="number-wrap">
        <input
          id={inputId}
          className="number-input"
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step="1"
          value={displayValue}
          disabled={disabled}
          aria-describedby={unitId}
          onFocus={() => setDraft(String(value))}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            if (raw.trim() === "") return;
            const next = Number(raw);
            if (!Number.isFinite(next)) return;
            const floored = Math.floor(next);
            if (floored >= min && floored <= max && floored !== value) {
              onChange(floored);
            }
          }}
          onBlur={() => commitDraft(draft)}
          onKeyDown={handleKeyDown}
        />
        <span id={unitId} className="number-unit">
          {unit}
        </span>
      </span>
    </div>
  );
}

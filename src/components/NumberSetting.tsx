import { useId } from "react";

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
          value={value}
          disabled={disabled}
          aria-describedby={unitId}
          onChange={(e) => {
            if (e.target.value === "") return;
            const next = Number(e.target.value);
            if (Number.isFinite(next))
              onChange(Math.min(max, Math.max(min, Math.floor(next))));
          }}
        />
        <span id={unitId} className="number-unit">
          {unit}
        </span>
      </span>
    </div>
  );
}

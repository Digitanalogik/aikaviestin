import { useState, type FormEvent } from "react";
import { Activity, ChevronRight, Plus, Trash2 } from "lucide-react";
import { getBuiltInPresets, type Preset } from "../domain/storage";
import { MODES } from "../modes";

export interface PresetsPanelProps {
  customPresets: readonly Preset[];
  locked: boolean;
  canSavePreset?: boolean;
  onChoosePreset: (preset: Preset) => void;
  onAddPreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
}

export function PresetsPanel({
  customPresets,
  locked,
  canSavePreset = true,
  onChoosePreset,
  onAddPreset,
  onDeletePreset,
}: PresetsPanelProps) {
  const [showPresetForm, setShowPresetForm] = useState(false);
  const [presetName, setPresetName] = useState("");
  const builtInPresets = getBuiltInPresets(Date.now());

  function handleSubmit(event: FormEvent): void {
    event.preventDefault();
    const name = presetName.trim();
    if (!name || !canSavePreset || customPresets.length >= 30) return;
    onAddPreset(name);
    setPresetName("");
    setShowPresetForm(false);
  }

  return (
    <section className="presets-card card">
      <div className="section-heading presets-header">
        <div className="section-heading-left">
          <span className="heading-icon amber">
            <Activity size={19} />
          </span>
          <div>
            <h2>Quick presets</h2>
            <p>One tap to get going</p>
          </div>
        </div>
        <button
          type="button"
          className="add-preset-btn"
          onClick={() => setShowPresetForm((v) => !v)}
          aria-label="Save custom preset"
        >
          <Plus size={18} />
        </button>
      </div>
      {showPresetForm && (
        <form className="preset-form" onSubmit={handleSubmit}>
          <input
            aria-label="Preset name"
            maxLength={40}
            value={presetName}
            placeholder="Name your preset…"
            onChange={(e) => setPresetName(e.target.value)}
            required
          />
          <button
            type="submit"
            disabled={
              !presetName.trim() || !canSavePreset || customPresets.length >= 30
            }
            title={
              !canSavePreset
                ? "Enter a valid target timestamp before saving"
                : undefined
            }
          >
            Save
          </button>
        </form>
      )}
      <div className="preset-list">
        {[...builtInPresets, ...customPresets].map((preset) => {
          const Icon = MODES[preset.mode].icon;
          return (
            <div className="preset-row" key={preset.id}>
              <button
                type="button"
                disabled={locked}
                title={locked ? "Reset timer to apply preset" : undefined}
                onClick={() => onChoosePreset(preset)}
              >
                <span className="preset-icon">
                  <Icon size={17} />
                </span>
                <span className="preset-name">
                  {preset.name}
                  <small>{MODES[preset.mode].label}</small>
                </span>
                <ChevronRight size={16} className="preset-arrow" />
              </button>
              {!preset.builtIn && (
                <button
                  type="button"
                  className="remove-preset"
                  aria-label={`Delete preset ${preset.name}`}
                  onClick={() => onDeletePreset(preset.id)}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

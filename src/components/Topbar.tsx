import type { RefObject } from "react";
import { ChevronRight, Fullscreen, Menu, Volume2, VolumeX } from "lucide-react";
import type { TimerMode } from "../domain/timer";
import { MODES } from "../modes";

export interface TopbarProps {
  mode: TimerMode;
  mobileNav: boolean;
  soundEnabled: boolean;
  fullscreen: boolean;
  fullscreenSupported: boolean;
  menuButtonRef?: RefObject<HTMLButtonElement | null>;
  fullscreenButtonRef?: RefObject<HTMLButtonElement | null>;
  onToggleMobileNav: () => void;
  onToggleSound: () => void;
  onToggleFullscreen: () => void;
}

export function Topbar({
  mode,
  mobileNav,
  soundEnabled,
  fullscreen,
  fullscreenSupported,
  menuButtonRef,
  fullscreenButtonRef,
  onToggleMobileNav,
  onToggleSound,
  onToggleFullscreen,
}: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          ref={menuButtonRef}
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={mobileNav}
          aria-controls="sidebar-nav"
          className="icon-button mobile-menu"
          onClick={onToggleMobileNav}
        >
          <Menu size={21} />
        </button>
        <span className="breadcrumb">Workspace</span>
        <ChevronRight size={15} className="muted-icon" />
        <span className="breadcrumb-current">{MODES[mode].label}</span>
      </div>
      <div className="topbar-actions">
        <span className="session-badge">
          <span className="online-dot" /> LOCAL-FIRST
        </span>
        <button
          type="button"
          className="icon-button"
          title="Toggle sound"
          aria-label={soundEnabled ? "Mute alerts" : "Enable alerts"}
          onClick={onToggleSound}
        >
          {soundEnabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>
        <button
          ref={fullscreenButtonRef}
          type="button"
          className="icon-button"
          title={
            !fullscreen && !fullscreenSupported
              ? "Fullscreen unavailable"
              : "Toggle fullscreen"
          }
          aria-label="Toggle fullscreen"
          onClick={onToggleFullscreen}
        >
          <Fullscreen size={19} />
        </button>
      </div>
    </header>
  );
}

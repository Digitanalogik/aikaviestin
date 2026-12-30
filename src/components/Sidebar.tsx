import { ChevronRight, Keyboard, Timer } from "lucide-react";
import type { TimerMode } from "../domain/timer";
import { MODES, type ModeDetails } from "../modes";

export interface SidebarProps {
  mode: TimerMode;
  mobileNav: boolean;
  onSelectMode: (mode: TimerMode) => void;
}

export function Sidebar({ mode, mobileNav, onSelectMode }: SidebarProps) {
  return (
    <aside
      id="sidebar-nav"
      className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}
    >
      <div className="brand">
        <span className="brand-mark">
          <Timer size={23} strokeWidth={2.4} />
        </span>
        <div>
          <strong>
            AIKA <span>VIESTIN</span>
          </strong>
          <small>YOUR TIME, ENGINEERED</small>
        </div>
      </div>
      <div className="sidebar-group-title">WORKSPACE</div>
      <nav className="mode-nav" aria-label="Timer modes">
        {(Object.entries(MODES) as [TimerMode, ModeDetails][]).map(
          ([id, item]) => {
            const Icon = item.icon;
            return (
              <button
                key={id}
                type="button"
                className={`mode-nav-item ${mode === id ? "selected" : ""}`}
                aria-current={mode === id ? "page" : undefined}
                title={item.description}
                onClick={() => onSelectMode(id)}
              >
                <Icon size={20} strokeWidth={1.8} />
                <span>{item.label}</span>
                {mode === id && (
                  <ChevronRight size={17} className="nav-chevron" />
                )}
              </button>
            );
          },
        )}
      </nav>
      <div className="sidebar-spacer" />
      <div className="hint-panel">
        <span className="hint-icon">
          <Keyboard size={18} />
        </span>
        <strong>Keyboard shortcuts</strong>
        <p>
          <kbd>Space</kbd> Start / pause
        </p>
        <p>
          <kbd>R</kbd> Reset timer
        </p>
        <p>
          <kbd>L</kbd> Record lap
        </p>
      </div>
      <div className="sidebar-footer">
        <span className="online-dot" /> A small tool for big moments{" "}
        <span className="version">v1.2.0</span>
      </div>
    </aside>
  );
}

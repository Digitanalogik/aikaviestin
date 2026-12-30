import {
  BrainCircuit,
  CalendarClock,
  Clock,
  Hourglass,
  Repeat2,
  Timer,
} from "lucide-react";
import type { PhaseKind, TimerMode } from "./domain/timer";

export interface ModeDetails {
  label: string;
  title: string;
  subtitle: string;
  description: string;
  icon: typeof Timer;
}

export const MODES: Record<TimerMode, ModeDetails> = {
  clock: {
    label: "Time",
    title: "Present moment.",
    subtitle: "A calm, clear wall clock for your screen.",
    description: "Display the current local time in a serene screensaver view.",
    icon: Clock,
  },
  stopwatch: {
    label: "Stopwatch",
    title: "Every second counts.",
    subtitle: "Measure your moments with precision.",
    description: "Measure time, capture laps and find your pace.",
    icon: Timer,
  },
  countdown: {
    label: "Countdown",
    title: "Make every moment count.",
    subtitle: "A simple countdown for whatever is next.",
    description: "Pick a duration. Stay in the moment.",
    icon: Hourglass,
  },
  pomodoro: {
    label: "Pomodoro",
    title: "Find your focus.",
    subtitle: "Build momentum, one session at a time.",
    description: "Deep work and intentional breaks.",
    icon: BrainCircuit,
  },
  intervals: {
    label: "Intervals",
    title: "Push. Recover. Repeat.",
    subtitle: "Training sessions, perfectly paced.",
    description: "Your workout, on your schedule.",
    icon: Repeat2,
  },
  timestamp: {
    label: "Timestamp",
    title: "Count down to the moment.",
    subtitle: "Live time remaining to any date and time.",
    description: "Track time left until New Year, holidays, or any deadline.",
    icon: CalendarClock,
  },
};

export const PHASE_KIND_LABELS: Record<PhaseKind, string> = {
  countdown: "Countdown",
  focus: "Focus",
  shortBreak: "Short break",
  longBreak: "Long break",
  prepare: "Get ready",
  work: "Work",
  rest: "Rest",
  timestamp: "Timestamp",
};

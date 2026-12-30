import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  playPhaseSignal,
  resetAudioAdapterForTest,
  unlockAudio,
} from "../src/adapters/audio";

interface MockOscillator {
  type: OscillatorType;
  frequency: { value: number };
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  onended: (() => void) | null;
}

interface MockGain {
  gain: {
    setValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

interface MockContext {
  state: AudioContextState;
  currentTime: number;
  destination: object;
  resume: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  createOscillator: ReturnType<typeof vi.fn>;
  createGain: ReturnType<typeof vi.fn>;
  oscillators: MockOscillator[];
  gains: MockGain[];
}

describe("audio adapter (F-06)", () => {
  const originalAudioContext = window.AudioContext;
  let contexts: MockContext[];

  function installMockAudio(initialState: AudioContextState = "suspended") {
    contexts = [];
    class FakeAudioContext {
      state: AudioContextState = initialState;
      currentTime = 1;
      destination = {};
      oscillators: MockOscillator[] = [];
      gains: MockGain[] = [];
      resume = vi.fn(() => {
        this.state = "running";
        return Promise.resolve();
      });
      close = vi.fn(() => {
        this.state = "closed";
        return Promise.resolve();
      });
      createOscillator = vi.fn(() => {
        const osc: MockOscillator = {
          type: "sine",
          frequency: { value: 0 },
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          onended: null,
        };
        this.oscillators.push(osc);
        return osc;
      });
      createGain = vi.fn(() => {
        const gain: MockGain = {
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
          disconnect: vi.fn(),
        };
        this.gains.push(gain);
        return gain;
      });
      constructor() {
        contexts.push(this as unknown as MockContext);
      }
    }
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      writable: true,
      value: FakeAudioContext,
    });
  }

  beforeEach(() => {
    resetAudioAdapterForTest();
  });

  afterEach(() => {
    resetAudioAdapterForTest();
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      writable: true,
      value: originalAudioContext,
    });
  });

  it("unlocks a shared AudioContext on gesture and reuses it across signals", () => {
    installMockAudio("suspended");

    unlockAudio();
    expect(contexts).toHaveLength(1);
    expect(contexts[0].resume).toHaveBeenCalledTimes(1);

    playPhaseSignal(false);
    playPhaseSignal(true);
    expect(contexts).toHaveLength(1);
    expect(contexts[0].oscillators).toHaveLength(2);
    expect(contexts[0].oscillators[0].frequency.value).toBe(680);
    expect(contexts[0].oscillators[1].frequency.value).toBe(950);
    expect(contexts[0].oscillators[0].stop).toHaveBeenCalledWith(1.2);
    expect(contexts[0].oscillators[1].stop).toHaveBeenCalledWith(1.34);

    contexts[0].oscillators[0].onended?.();
    expect(contexts[0].oscillators[0].disconnect).toHaveBeenCalledTimes(1);
    expect(contexts[0].gains[0].disconnect).toHaveBeenCalledTimes(1);
    expect(contexts[0].close).not.toHaveBeenCalled();
  });

  it("fails silently when AudioContext is unavailable or throws", () => {
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      writable: true,
      value: undefined,
    });
    expect(() => unlockAudio()).not.toThrow();
    expect(() => playPhaseSignal(true)).not.toThrow();

    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      writable: true,
      value: function ThrowingAudioContext() {
        throw new Error("Autoplay blocked");
      },
    });
    expect(() => unlockAudio()).not.toThrow();
    expect(() => playPhaseSignal(false)).not.toThrow();
  });
});

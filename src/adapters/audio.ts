/** Browser Web Audio cue adapter with gesture-unlocked singleton context. */

type AudioContextWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let sharedContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  const AudioContextCtor =
    window.AudioContext ?? (window as AudioContextWindow).webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!sharedContext || sharedContext.state === "closed") {
    sharedContext = new AudioContextCtor();
  }
  return sharedContext;
}

/** Call synchronously inside user-gesture handlers so mobile/Safari browsers unlock playback. */
export function unlockAudio(): void {
  try {
    const context = getAudioContext();
    if (context && context.state === "suspended") {
      void context.resume();
    }
  } catch {
    /* Sound is optional when browser policy disallows autoplay. */
  }
}

export function playPhaseSignal(completed: boolean): void {
  try {
    const context = getAudioContext();
    if (!context) return;
    if (context.state === "suspended") {
      void context.resume();
    }
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = "sine";
    tone.frequency.value = completed ? 950 : 680;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      context.currentTime + (completed ? 0.32 : 0.18),
    );
    tone.connect(gain);
    gain.connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + (completed ? 0.34 : 0.2));
    tone.onended = () => {
      tone.disconnect();
      gain.disconnect();
    };
  } catch {
    /* Sound is optional when browser policy disallows autoplay. */
  }
}

export function resetAudioAdapterForTest(): void {
  sharedContext = null;
}

/** Browser Web Audio cue adapter. Guarded so autoplay/unsupported browsers fail silently. */
export function playPhaseSignal(completed: boolean): void {
  try {
    const AudioContextCtor = window.AudioContext;
    if (!AudioContextCtor) return;
    const context = new AudioContextCtor();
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
      void context.close();
    };
  } catch {
    /* Sound is optional when browser policy disallows autoplay. */
  }
}

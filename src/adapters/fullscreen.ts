/** Browser fullscreen adapter. */
export type FullscreenResult = "entered" | "exited" | "unsupported" | "denied";

export function isFullscreen(): boolean {
  try {
    return Boolean(document.fullscreenElement);
  } catch {
    return false;
  }
}

export function isFullscreenSupported(): boolean {
  try {
    if (typeof document === "undefined") return false;
    if (document.fullscreenEnabled === false) return false;
    return typeof document.documentElement?.requestFullscreen === "function";
  } catch {
    return false;
  }
}

export async function toggleFullscreen(): Promise<FullscreenResult> {
  try {
    if (document.fullscreenElement) {
      if (typeof document.exitFullscreen !== "function") {
        return "unsupported";
      }
      await document.exitFullscreen();
      return "exited";
    }
    if (!isFullscreenSupported()) {
      return "unsupported";
    }
    await document.documentElement.requestFullscreen();
    return "entered";
  } catch {
    /* Fullscreen is optional when restricted by browser policy. */
    return "denied";
  }
}

export function subscribeFullscreenChange(
  listener: (fullscreen: boolean) => void,
): () => void {
  const onChange = () => listener(isFullscreen());
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

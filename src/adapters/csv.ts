import type { Lap } from "../domain/timer";

export function formatLapsCsv(laps: readonly Lap[]): string {
  const lines = [
    "lap,split_ms,total_ms",
    ...laps.map(
      (lap) =>
        `${lap.number},${Math.floor(lap.lapMs)},${Math.floor(lap.elapsedMs)}`,
    ),
  ];
  return `${lines.join("\n")}\n`;
}

export function downloadLapsCsv(
  laps: readonly Lap[],
  filename = "aika-viestin-laps.csv",
): void {
  const blob = new Blob([formatLapsCsv(laps)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

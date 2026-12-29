# Aika Viestin

A local-first, responsive timer app with four modes: **Stopwatch**, **Countdown**, **Pomodoro**, and **Intervals**.

**Deployment target:** [aika.viest.in](https://aika.viest.in)

This is a functional reference prototype intended to inform a specification-driven autonomous coding benchmark.

## Run

Requirements: Node.js 22.12+ (recommended), npm, modern browser.

```bash
npm install
npm run dev
```

Open the local URL shown by Vite, normally `http://localhost:5173`.

```bash
npm run check    # TypeScript
npm test         # Vitest
npm run build    # production dist/
npm run preview  # preview production dist/
```

## Features

- Stopwatch: centisecond display, pause/resume, lap captures, downloadable lap CSV.
- Countdown: configurable minutes and seconds, completion alert.
- Pomodoro: `N` focus sessions, short breaks after sessions 1..N-1, long break after session N, then completion; automatically advances phases.
- Intervals: optional prepare period, `N` work phases, recovery between work phases (no rest after last round); automatically advances phases.
- Timers derive current time from a monotonic clock (`performance.now()`) so hidden-tab throttling cannot accumulate clock drift.
- Presets: three bundled templates plus 30 optional user-saved custom presets. Settings persist in `localStorage`.
- Sound toggle, fullscreen, responsive layout, keyboard shortcuts (`Space`, `R`, `L`).
- Timers are deliberately **not** restored on page reload. Settings and custom presets are restored.

## Design

`src/domain/timer.ts` holds pure timer calculation, phase scheduling and session transitions. `src/hooks/useTimer.ts` handles real-time sampling. `src/App.tsx` renders UI and handles browser integration. `src/domain/storage.ts` validates local preferences.

The UI's 40 ms interval is a **refresh schedule, not the source of time**. The domain engine computes the correct phase based on elapsed monotonic milliseconds, even if several phases elapsed between refreshes.

## Benchmark fairness

**Do not provide this reference code to a benchmark agent.** Distribute only `timer-lab-challenge.zip` (or the files in `challenge/`). The spec specifies behavior rather than how to build the implementation.

## Offline verification note

Source is supplied with npm manifests; dependencies must be installed from an npm registry on a networked machine. The reference artifact was authored in an environment without npm registry access, so full React production-build execution cannot be asserted here. Domain logic is independently testable.

## Deployment

The production build is deployed to https://aika.viest.in with the CDK app in
`cdk/`: a private S3 bucket behind CloudFront, using the existing `*.viest.in`
certificate (no separate certificate needed). See
[cdk/README.md](cdk/README.md) for the deploy and day-to-day update workflow
(`npm run build` followed by `cdk deploy` from `cdk/`).


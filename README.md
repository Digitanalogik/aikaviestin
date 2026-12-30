# Aika Viestin

A local-first, responsive timer and clock app with six modes: **Time**, **Stopwatch**, **Countdown**, **Pomodoro**, **Intervals**, and **Timestamp**.

**Live site:** [https://aika.viest.in/](https://aika.viest.in/)

**Documentation:** [Knowledge bank](docs/KNOWLEDGE_BANK.md) · [Development & delivery principles](docs/DEVELOPMENT.md) · [Parallel worktree orchestration](docs/ORCHESTRATION.md) · [Agent and maintainer house rules](AGENTS.md) · [CDK runbook](cdk/README.md)

## Quick start

Requirements: Node.js 22.12 or newer, npm, and a modern browser.

```bash
npm install
npm run dev
```

Open the local URL shown by Vite, normally `http://localhost:5173`.

```bash
npm run verify       # format check, app + CDK typechecks, tests, CDK tests, and build
npm run check        # strict application TypeScript
npm run check:cdk    # CDK TypeScript
npm test             # Vitest domain, adapter, and UI tests
npm run test:cdk     # CDK infrastructure assertion tests
npm run build        # typecheck + production dist/
npm run preview      # preview the production build
npm run format       # format with pinned Prettier
npm run wt -- --help # parallel worktree manager
```

For CDK typechecking, run `cd cdk && npm run typecheck` after installing the CDK dependencies with `cd cdk && npm ci`.

## Features

- Time: calm ambient wall-clock screensaver displaying live local time, 24h/12h toggle, seconds/date toggles, ISO week, day progress, and borderless fullscreen screensaver mode.
- Stopwatch: centisecond display, pause/resume, lap captures, and downloadable lap CSV.
- Countdown: configurable minutes and seconds with completion alert.
- Pomodoro: `N` focus sessions, short breaks between rounds, and a long break after the final round; phases advance automatically.
- Intervals: optional preparation, `N` work phases, and recovery between rounds, with no rest after the final work phase.
- Timestamp: live wall-clock countdown to any target date and time (such as New Year 2027 or Christmas 2027) with quick targets, multi-day breakdown, and completion alert.
- Monotonic `performance.now()` timekeeping for duration modes so hidden-tab throttling does not accumulate clock drift, plus pure `nowEpochMs` wall-clock calculations for Timestamp mode.
- Four bundled presets plus custom presets, with settings and preferences persisted in `localStorage`.
- Sound toggle, fullscreen, responsive layout, keyboard shortcuts (`Space`, `R`, `L`), custom SVG favicon, and installable offline-first PWA support (`manifest.webmanifest` + build-time precaching Service Worker).
- Active timers and laps are deliberately **not** restored after reload; settings, sound preference, and custom presets are restored.

## Architecture

`src/domain/timer.ts` contains pure timer calculations, phase scheduling, and session transitions. `src/hooks/useTimer.ts` samples real time, `src/domain/storage.ts` validates local preferences under the compatibility key `timer-lab:v1`, `src/adapters/` isolates browser side effects (`audio`, `csv`, `fullscreen`, `pwa`), `src/pwa/serviceWorkerSource.ts` generates `dist/sw.js`, `src/components/` holds modular UI panels, and `src/App.tsx` coordinates them with tokenized styles in `src/styles/`.

The UI's 40 ms interval is a **refresh schedule, not the source of time**. The domain engine derives the current phase from elapsed monotonic milliseconds, including when several phases elapse between refreshes. Keep new timing logic in the domain and browser side effects in the React/browser layers.

The [knowledge bank](docs/KNOWLEDGE_BANK.md) records phase rules, persistence constraints, resolved fixes, and future roadmap proposals. Package metadata (`aika-viestin@1.3.0`), infrastructure (`aika-infra@1.3.0`), and the UI version badge (`v1.3.0`) are aligned for the `v1.3.0` release, while `localStorage` intentionally retains the `timer-lab:v1` compatibility key so existing users keep their saved settings and presets.

## Known status and maintenance

All P0–P1 and P3 audit items (`F-01`–`F-08`, `F-10`) are resolved, **Time Remaining to Timestamp** mode shipped in `v1.2.0`, and **Time** (ambient wall-clock screensaver) ships in **`v1.3.0`** with deterministic domain, hook, layout, fullscreen, storage, and UI tests (`74` Vitest + `2` CDK tests). `npm run verify` checks Prettier formatting, application and CDK TypeScript, Vitest, CDK assertions, and the Vite production build. See [DEVELOPMENT.md](docs/DEVELOPMENT.md) and the [knowledge bank](docs/KNOWLEDGE_BANK.md) for the roadmap and remaining platform hardening proposals (`F-09`).

## Deployment and releases

The production `dist/` build is deployed live to **https://aika.viest.in/** via the CDK stack in `cdk/` (private S3 bucket + CloudFront OAC + Route 53 + existing `*.viest.in` ACM certificate) and automated release-only GitHub Actions OIDC synchronization (`.github/workflows/release.yml`, gated by required approval in the `production` GitHub Environment). See [cdk/README.md](cdk/README.md) for infrastructure setup, outputs, and troubleshooting.

AWS deployment/destruction, Git tags, and GitHub releases require separate explicit approval; a push or the `GO!` authorization does not imply them. Future releases should use semantic versions and new `vX.Y.Z` tags without rewriting published releases (`v1.0.0`, `v1.1.0`, `v1.1.1`, `v1.2.0`).

## License

MIT — see [LICENSE](LICENSE).

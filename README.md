# Aika Viestin

A local-first, responsive timer app with four modes: **Stopwatch**, **Countdown**, **Pomodoro**, and **Intervals**.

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
npm run verify       # format check, app + CDK typechecks, tests, and build
npm run check        # strict application TypeScript
npm run check:cdk    # CDK TypeScript
npm test             # Vitest domain, adapter, and UI tests
npm run build        # typecheck + production dist/
npm run preview      # preview the production build
npm run format       # format with pinned Prettier
npm run wt -- --help # parallel worktree manager
```

For CDK typechecking, run `cd cdk && npm run typecheck` after installing the CDK dependencies with `cd cdk && npm ci`.

## Features

- Stopwatch: centisecond display, pause/resume, lap captures, and downloadable lap CSV.
- Countdown: configurable minutes and seconds with completion alert.
- Pomodoro: `N` focus sessions, short breaks between rounds, and a long break after the final round; phases advance automatically.
- Intervals: optional preparation, `N` work phases, and recovery between rounds, with no rest after the final work phase.
- Monotonic `performance.now()` timekeeping so hidden-tab throttling does not accumulate clock drift.
- Three bundled presets plus custom presets, with settings and preferences persisted in `localStorage`.
- Sound toggle, fullscreen, responsive layout, and keyboard shortcuts (`Space`, `R`, `L`).
- Active timers and laps are deliberately **not** restored after reload; settings, sound preference, and custom presets are restored.

## Architecture

`src/domain/timer.ts` contains pure timer calculations, phase scheduling, and session transitions. `src/hooks/useTimer.ts` samples real time, `src/domain/storage.ts` validates local preferences under the compatibility key `timer-lab:v1`, `src/adapters/` isolates browser side effects (`audio`, `csv`, `fullscreen`), `src/components/` holds modular UI panels, and `src/App.tsx` coordinates them with tokenized styles in `src/styles/`.

The UI's 40 ms interval is a **refresh schedule, not the source of time**. The domain engine derives the current phase from elapsed monotonic milliseconds, including when several phases elapse between refreshes. Keep new timing logic in the domain and browser side effects in the React/browser layers.

The [knowledge bank](docs/KNOWLEDGE_BANK.md) records phase rules, persistence constraints, the audit backlog, and proposed maintenance work. The current `v1.0.0` release coexists with root package metadata that still says `timer-lab@0.1.0`; that drift is intentionally documented rather than silently changed.

## Known status and maintenance

F-01 (numeric-setting accessible labels) is fixed and `npm run verify` passes locally across formatting, application and CDK typechecks, tests, and production build. See the [knowledge bank](docs/KNOWLEDGE_BANK.md#6-audit-findings-and-repair-backlog) for remaining P1–P3 findings and the [orchestration guide](docs/ORCHESTRATION.md) for parallel worktree collaboration.

## Deployment and releases

The production `dist/` build is deployed with the CDK app in `cdk/` to a private S3 bucket behind CloudFront, with Route 53 serving `aika.viest.in` and the existing `*.viest.in` certificate. See [cdk/README.md](cdk/README.md) for prerequisites, commands, outputs, and troubleshooting.

AWS deployment/destruction, Git tags, and GitHub releases require separate explicit approval; a push or the `GO!` authorization does not imply them. Future releases should use semantic versions and new `vX.Y.Z` tags without rewriting `v1.0.0`.

## License

MIT — see [LICENSE](LICENSE).

# AGENTS.md

## Project identity and scope

Aika Viestin is a local-first, responsive single-page app with six modes: Time (ambient wall-clock screensaver), Stopwatch, Countdown, Pomodoro, Intervals, and Timestamp (time remaining to a target date/time). The live site is `https://aika.viest.in/`. It uses React, TypeScript, Vite, plain CSS, and browser APIs; there is no backend, account system, tracking, or remote data source. Active duration timers and laps are deliberately not restored after a reload, while settings (including clock preferences and target timestamp), sound preference, and custom presets are persisted locally.

Read [docs/carbon_mental_map.md](docs/carbon_mental_map.md) for the historical audit, [docs/KNOWLEDGE_BANK.md](docs/KNOWLEDGE_BANK.md) for the curated architecture reference, [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for future development, backlog, and delivery policy, and [docs/ORCHESTRATION.md](docs/ORCHESTRATION.md) for parallel worktree orchestration. Read [cdk/README.md](cdk/README.md) before infrastructure work.

## Stack and commands

- Use Node.js 22.12 or newer and npm. The package is ESM (`"type": "module"`).
- React 19, Vite 6, strict TypeScript, Vitest with jsdom, Testing Library, lucide-react, and global CSS are already in use. Do not introduce another framework, state manager, router, or backend without a clear requirement.
- Run application commands from the repository root. Install dependencies with `npm install` when needed: `npm run dev`, `npm run check`, `npm run check:cdk`, `npm test`, `npm run test:cdk`, `npm run build`, `npm run preview`, `npm run format`, `npm run format:check`, `npm run verify`, and `npm run wt -- <command>`.
- CDK commands run from `cdk/` after `npm ci` there. `npm run typecheck` and `npm test` (or `npm run check:cdk` and `npm run test:cdk` from the root) are safe to run locally; `cdk synth`, `cdk diff`, `cdk deploy`, and `cdk destroy` are separate AWS operations requiring explicit approval.
- Prettier is pinned in root `devDependencies` with `.prettierignore`. Use `npm run format` to format and `npm run verify` as the canonical local verification gate (formatting, root TypeScript, CDK TypeScript, Vitest, CDK assertion tests, and Vite build).
- Do not edit `package-lock.json` manually or commit generated files such as `node_modules`, `dist`, `worktrees`, or `cdk/cdk.out`.

## Architecture and file map

- `src/domain/timer.ts`: pure timer domain model. Keep React and DOM dependencies out of this file. It owns timer types, settings, phase construction, elapsed-time calculations, state transitions, laps, and time formatting.
- `src/hooks/useTimer.ts`: React integration for the four monotonic duration modes. It samples `performance.now()`, settles completed sessions, and resets synchronously when the mode or phase plan changes.
- `src/hooks/useTimestampTimer.ts`: React integration for Timestamp mode. It samples `Date.now()` while active and running (stopping automatically once reached) and passes explicit `nowEpochMs` into pure `viewTimestamp`.
- `src/hooks/useClock.ts`: React integration for Time (wall-clock screensaver) mode. It samples `Date.now()` while active and passes explicit `nowEpochMs` into pure `viewClock`.
- `src/domain/storage.ts`: localStorage persistence, settings normalization, built-in presets, and custom-preset validation.
- `src/App.tsx`: thin UI state coordinator wiring `useTimer`, preferences, keyboard shortcuts, sound effects, and panel components. Keep timer calculations in the domain rather than adding them here.
- `src/modes.ts`: mode metadata and phase-kind display labels.
- `src/adapters/`: browser-side adapters (`audio.ts`, `csv.ts`, `fullscreen.ts`, `pwa.ts`). Keep DOM/Web API side effects isolated here.
- `src/pwa/serviceWorkerSource.ts`: pure build-time Service Worker precache generator imported by `vite.config.ts` to emit `dist/sw.js` with content-derived cache names.
- `public/`: static PWA assets (`favicon.svg`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`) copied verbatim to `dist/`.
- `src/components/`: modular UI panels (`ClockScreensaver.tsx`, `NumberSetting.tsx`, `Sidebar.tsx`, `Topbar.tsx`, `TimerDial.tsx`, `SettingsPanel.tsx`, `PresetsPanel.tsx`, `SessionTimeline.tsx`) designed for parallel, low-conflict edits. `clockLayout.ts` is the pure, hysteresis-stable fit model that decides whether the Time dial is framed; never base that decision on measurements of the rendered dial.
- `src/styles/`: modular CSS entrypoint (`app.css`) importing design tokens (`tokens.css`), layout (`layout.css`), dial/actions (`timer.css`), side/bottom panels (`panels.css`), and responsive/reduced-motion rules (`responsive.css`) with breakpoints at 1150, 850, 680, and 390 px. Preserve keyboard focus styles, mobile navigation, and reduced-motion support.
- `src/main.tsx`, `index.html`, `vite.config.ts`: React mount, HTML entry, React plugin, and Vitest jsdom configuration. Tests are included from `tests/**/*.test.ts` and `tests/**/*.test.tsx`.
- `tests/`: deterministic Vitest domain, adapter, and Testing Library interaction tests. Add focused per-feature test files beside the behavior being changed.
- `scripts/worktree.mjs`: coordinator-integrated parallel worktree CLI (`npm run wt -- create|bootstrap|list|audit|verify|integrate|clean`) with exclusive write-scope leases stored under `<git-common-dir>/wt-leases/`.
- `workflows/parallel_worktrees.py` and `workflows/README.md`: reusable Antigravity `run_workflow` fan-out script for parallel worktree workers.
- `cdk/bin/aika.ts`: CDK entrypoint, context validation, `dist/index.html` existence guard, stack environment, domain/certificate/GitHub OIDC wiring, and the `dist/` asset path.
- `cdk/lib/aika-stack.ts`: private retained S3, CloudFront/OAC, bucket deployment, Route 53 aliases, least-privilege `GitHubDeployRole` (OIDC), and outputs.
- `cdk/test/aika-stack.test.ts`: `aws-cdk-lib/assertions` tests verifying bucket privacy/retention, HTTPS/OAC, and OIDC least-privilege IAM rules.
- `.github/workflows/ci.yml` and `.github/workflows/release.yml`: verification CI (no AWS mutations) and release-only OIDC production sync gated by the `production` GitHub Environment.
- `cdk/cdk.json` and `cdk/cdk.context.json`: CDK context and deployment configuration. The context cache is intentionally tracked; review it before changes.
- `cdk/README.md`: infrastructure runbook and deployed-resource/debugging reference.
- `docs/carbon_mental_map.md`: historical audit snapshot; revalidate findings before acting on them.
- `docs/KNOWLEDGE_BANK.md`: durable architecture, audit, and feature-roadmap reference.
- `docs/DEVELOPMENT.md`: forward-looking development principles, roadmap, backlog, and live release-only CI/CD delivery model.
- `docs/ORCHESTRATION.md` and `docs/templates/worker-brief.md`: parallel worktree orchestration protocol, file-ownership leases, and worker handoff template.

## Timing and behavior invariants

- Use `performance.now()` for elapsed time in duration modes (`stopwatch`, `countdown`, `pomodoro`, `intervals`). The 40 ms interval in `useTimer` is only a refresh/settlement schedule, never the source of elapsed time; it must catch up after background-tab throttling or a delay spanning several phases.
- Keep domain calculations in milliseconds and pass an explicit `nowMs` (or explicit `nowEpochMs` for wall-clock Timestamp mode) into pure functions so tests remain deterministic. Never call `Date.now()` or `performance.now()` inside `src/domain/timer.ts`, and never count interval ticks.
- `viewTimer` derives the current phase from elapsed time. Exact phase boundaries select the next phase, elapsed time is clamped at completion, and remaining time never becomes negative.
- Starting, pausing, and resuming must exclude paused time. Completed sessions cannot be restarted through `startSession`; reset creates a new session. Laps are recorded only while running, with each split measured from the previous lap.
- Stopwatch has no phase plan and displays centiseconds using floor rounding. The primary countdown display uses ceiling seconds and must never show a negative duration. Preserve the existing hour/minute/second formatting behavior.
- Countdown has one phase and cannot start at zero total duration. Pomodoro alternates focus and breaks, using a long break after the final focus round. Intervals optionally include preparation, then work/rest phases, with no rest after the final work phase. These sequences are covered by tests; do not change them casually.
- Configuration inputs are locked while a timer is running or paused. Preserve the existing reset-to-edit workflow unless the product requirement explicitly changes it.

## Persistence and browser safety

- The legacy storage key is `timer-lab:v1`; retain it for compatibility with existing preferences unless a migration is explicitly requested. Persist only `settings`, `soundEnabled`, and `customPresets`; do not persist an active session or laps as part of a routine change.
- Normalize untrusted stored values and fall back safely when storage or JSON parsing fails. Custom presets are limited to 30 entries and names to 40 characters; built-in presets are not user-editable.
- Clone settings/preset objects when copying them so nested values are not shared accidentally.
- Keep localStorage, audio, fullscreen, keyboard, and download behavior in the React/browser layers. Browser APIs may be unavailable or restricted, so retain the existing guarded error handling.

## Code and testing conventions

- Follow the existing functional-component and hook style, strict TypeScript, and type-only imports where appropriate. `noUnusedLocals` and `noUnusedParameters` are enabled.
- Prefer small, pure domain functions and explicit types over adding UI-side timer logic. Use the existing dependencies and naming conventions.
- Test exact boundaries, pause/resume, background catch-up, completion clamping, formatting, phase ordering, malformed storage, and user interactions. Use explicit timestamps rather than real-time sleeps.
- Preserve accessible labels, roles, live regions, keyboard behavior, responsive layouts, and reduced-motion handling when changing the UI.

## House rules for feature changes

- Preserve the local-first/no-backend boundary and the timing, phase, formatting, and persistence invariants above unless the user explicitly requests a behavior change or storage migration.
- Keep timing calculations in pure domain functions and browser side effects in React/browser layers. Do not add UI-side timekeeping or a new state manager by accident.
- Treat the audit findings and roadmap in `docs/KNOWLEDGE_BANK.md` and the delivery policy in `docs/DEVELOPMENT.md` as proposals, not automatic instructions. Implement a finding only when requested or approved, and add regression coverage for the behavior.
- Make the smallest coherent change, follow existing functional-component/hook and strict-TypeScript conventions, and preserve accessible labels, keyboard behavior, responsive layouts, focus styles, and reduced-motion support.
- Update relevant documentation when architecture, commands, storage, deployment, or operational boundaries change. Do not present unverified audit claims as completed fixes.

## Parallel worktree orchestration

- Follow [docs/ORCHESTRATION.md](docs/ORCHESTRATION.md) when running multiple agents concurrently. Local worktrees live under gitignored `worktrees/<slug>` on `wt/<slug>` branches, managed via `npm run wt -- <command>`.
- **Coordinator (`main`):** partitions work into disjoint `--scope` leases, creates/bootstraps worktrees, runs `npm run wt -- integrate <slug>` serially (audit -> rebase -> `npm run verify` -> local merge -> cleanup), batches shared doc/wiring edits, and handles `GO!` pushes.
- **Worktree Worker (`wt/<slug>`):** operates strictly inside `worktrees/<slug>`, edits only its leased `--scope`, leaves shared docs/manifests untouched (reporting `doc_notes` in its handoff), commits to `wt/<slug>`, and **never** runs `git push`, merges to `main`, or invokes AWS/CDK commands—even if `GO!` appears in context.

## GitHub and `GO!` authorization

- GitHub is configured as `origin`: `git@github.com:Digitanalogik/aikaviestin.git` (SSH). The repository is currently on `main`.
- The exact phrase `GO!` is shorthand for: **stage every modified project file, including newly added and deleted files; commit them with a compact, informative description; and push to `origin` (currently `origin main`)**. Any other branch or remote requires separate explicit approval. Review status and diff first; use `git add -A` only after excluding generated dependencies, build output, context output, and secrets.
- Use a compact, informative commit message that identifies the substantive change, such as `docs: add Aika Viestin maintenance guide`, rather than `update`.
- `GO!` does **not** authorize force-pushing, history rewrites, pushing another remote/branch, creating or moving tags, publishing releases, or any AWS operation. Those require separate explicit approval. If there are no changes, do not create an empty commit.
- After a successful push, report the commit hash and destination. If the push fails, report the error and leave the commit local rather than attempting a destructive recovery.

## AWS production and releases

- Git permission and production deployment permission are independent. Never infer permission for `cdk deploy`, `cdk destroy`, cache invalidation, DNS changes, or other AWS mutations from `GO!`.
- For an explicitly approved AWS update, follow `cdk/README.md`: create a fresh production build, inspect synth/diff, deploy, and verify the site. Never deploy merely to publish a commit.
- `.github/workflows/ci.yml` runs verification on pushes and PRs without AWS credentials. `.github/workflows/release.yml` runs only on published GitHub releases and requires manual approval in the `production` GitHub Environment plus the deployed OIDC role; ordinary pushes never deploy to AWS.
- Published tags and GitHub releases (`v1.0.0`, `v1.1.0`, `v1.1.1`, `v1.2.0`, `v1.3.0`) must not be rewritten or silently changed; use a subsequent semantic-version release when explicitly requested.

## Change workflow

1. Read `AGENTS.md`, the relevant knowledge-bank sections, and the relevant domain, hook, UI, infrastructure, and test files before editing.
2. Make the smallest coherent change and add or update regression tests for behavior changes, including boundary and error cases.
3. Run `npm run format` and `npm run verify` (which checks Prettier, root TypeScript, CDK TypeScript, Vitest, CDK assertion tests, and the Vite build). If dependencies cannot be installed or a check cannot run, report that limitation rather than claiming success.
4. Review the final diff and ensure unrelated files were not changed. Leave the changes uncommitted unless `GO!` or another explicit Git instruction was given.

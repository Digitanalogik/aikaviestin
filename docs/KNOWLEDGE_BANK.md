# Aika Viestin — Knowledge Bank

> Consolidated from the supplied Gemini 4 Carbon audit and local verification on 2026-12-30. This document is a maintenance reference, not a claim that every finding has been fixed. Re-read the relevant code and tests before acting. For forward-looking development, backlog, and delivery principles, see [DEVELOPMENT.md](DEVELOPMENT.md).

## 1. Identity and current state

- **Product:** Aika Viestin (`aika-viestin`), a local-first clock and timer workspace with six modes (**Time**, **Stopwatch**, **Countdown**, **Pomodoro**, **Intervals**, and **Timestamp**), deployed live to [https://aika.viest.in/](https://aika.viest.in/).
- **Repository:** `git@github.com:Digitanalogik/aikaviestin.git` (Git SHA-256 object format), branch `main`.
- **Live site:** [https://aika.viest.in/](https://aika.viest.in/).
- **Releases & versioning:** `v1.0.0` (`9a5c9ff`), `v1.1.0` (first live GitHub OIDC release), `v1.1.1` (SVG favicon, offline PWA, full site metadata), `v1.2.0` (**Time Remaining to Timestamp** mode), and **`v1.3.0`** (**Time** ambient wall-clock screensaver mode, pure hysteresis-stable dial layout, cross-tab `storage` sync, DST-safe day progress, async fullscreen error handling, and accessibility/focus hardening). `package.json` (`aika-viestin@1.3.0`), `cdk/package.json` (`aika-infra@1.3.0`), and the sidebar badge (`v1.3.0`) are aligned.
- **Runtime:** Node.js `>=22.12.0`, npm, React 19, strict TypeScript, Vite 6, Vitest 5/jsdom, Testing Library, lucide-react, and modular tokenized CSS.
- **Infrastructure & delivery:** AWS CDK 2.280 (`AikaStack` in `eu-north-1`) provisions a private retained S3 bucket, CloudFront with OAC, Route 53 aliases for `aika.viest.in` (using the `us-east-1` `*.viest.in` ACM cert), and the least-privilege GitHub OIDC deploy role (`aika-viestin-github-deploy`). `.github/workflows/ci.yml` verifies pushes/PRs, and `.github/workflows/release.yml` deploys published releases after manual `production` Environment approval.
- **Product boundaries:** no backend, accounts, tracking, or remote timer data. Active sessions and laps are ephemeral; settings (including clock display preferences), sound preference, and timer-mode custom presets stay in browser `localStorage` under the compatibility key `timer-lab:v1` with cross-tab merge and `storage`-event synchronization.

## 2. End-to-end mental map

```text
Browser UI (src/App.tsx -> src/components/*)
  -> src/hooks/useTimer.ts -> src/domain/timer.ts (pure calculations)
  -> src/domain/storage.ts -> localStorage (timer-lab:v1)
  -> src/adapters/* (Web Audio, CSV export, fullscreen, PWA SW registration) & keyboard listeners

Vite production build (+ build-time dist/sw.js) -> dist/
  -> GitHub Actions Release OIDC (aika-viestin-github-deploy) -> private S3 (split Cache-Control)
  -> CloudFront + OAC -> Route 53 -> https://aika.viest.in/
```

The 40 ms loop in `useTimer.ts` is a refresh/settlement schedule, **not** the clock source. Elapsed time always comes from monotonic `performance.now()` values passed into pure domain functions.

## 3. Module and file inventory

| Path                                           | Responsibility and boundary                                                                                                                                                                        |
| :--------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/domain/timer.ts`                          | Pure types, settings, phase plans, session transitions, elapsed time, laps, and formatting. No React or DOM imports.                                                                               |
| `src/domain/storage.ts`                        | localStorage adapter, settings normalization, built-in presets, and custom-preset limits.                                                                                                          |
| `src/hooks/useTimer.ts`                        | React bridge for monotonic duration modes: memoized phases, monotonic sampling, completion settlement, and synchronous reset on plan changes.                                                      |
| `src/hooks/useTimestampTimer.ts`               | React bridge for Timestamp mode: wall-clock `Date.now()` sampling while active/running, stopping automatically upon completion.                                                                    |
| `src/hooks/useClock.ts`                        | React bridge for Time (wall-clock screensaver) mode: wall-clock `Date.now()` sampling while active, with a boundary-aligned schedule and a synchronous refresh when activation or Seconds changes. |
| `src/App.tsx`                                  | Thin top-level UI coordinator: preferences, keyboard shortcuts, sound trigger, and panel wiring. Keep calculations in the domain.                                                                  |
| `src/modes.ts`                                 | Mode display metadata and phase-kind labels.                                                                                                                                                       |
| `src/adapters/*`                               | Isolated browser adapters (`audio.ts`, `csv.ts`, `fullscreen.ts`, `pwa.ts`).                                                                                                                       |
| `src/pwa/serviceWorkerSource.ts`               | Pure build-time Service Worker generator emitting `dist/sw.js` with deterministic cache versions and precache asset list.                                                                          |
| `public/*`                                     | Static brand icons (`favicon.svg`, `icon-192.png`, `icon-512.png`) and Web App Manifest (`manifest.webmanifest`).                                                                                  |
| `src/components/*`                             | Modular UI panels (`ClockScreensaver`, `NumberSetting`, `Sidebar`, `Topbar`, `TimerDial`, `SettingsPanel`, `PresetsPanel`, `SessionTimeline`).                                                     |
| `src/styles/*`                                 | Modular CSS entrypoint (`app.css`) importing `tokens.css`, `layout.css`, `timer.css`, `panels.css`, and `responsive.css` (1150/850/680/390px).                                                     |
| `src/main.tsx`, `index.html`, `vite.config.ts` | React mount, HTML entry, React plugin, and Vitest jsdom configuration.                                                                                                                             |
| `tests/`                                       | Deterministic domain, adapter, and Testing Library interaction tests.                                                                                                                              |
| `scripts/worktree.mjs`                         | Parallel worktree lifecycle, exclusive write-scope lease auditing, and coordinator integration CLI (`npm run wt`).                                                                                 |
| `workflows/parallel_worktrees.py`              | Reusable Antigravity `run_workflow` fan-out script for parallel worktree orchestration.                                                                                                            |
| `cdk/bin/aika.ts`                              | CDK entrypoint, context validation, stack environment, domain, certificate, and `dist/` path.                                                                                                      |
| `cdk/lib/aika-stack.ts`                        | S3 retention/privacy, CloudFront/OAC, bucket deployment, Route 53 aliases, and outputs.                                                                                                            |
| `cdk/README.md`                                | Infrastructure runbook, deployment commands, outputs, verification, and troubleshooting.                                                                                                           |
| `docs/KNOWLEDGE_BANK.md`                       | This consolidated architecture, audit, and roadmap reference.                                                                                                                                      |
| `docs/ORCHESTRATION.md`                        | Parallel worktree orchestration protocol, ownership leases, and coordinator integration guide.                                                                                                     |
| `AGENTS.md`                                    | Concise operational contract for AI agents and human maintainers.                                                                                                                                  |

## 4. Domain and persistence invariants

- **Time:** use `performance.now()` and explicit `nowMs` parameters. Never count interval ticks or use `Date.now()` for elapsed time. Catch up correctly after hidden-tab throttling or delays spanning multiple phases.
- **State:** `idle -> running -> paused -> running` must exclude paused time. Completion clamps elapsed time to the total; remaining time never becomes negative. Reset creates a new session, and completed sessions cannot be restarted through `startSession`.
- **Boundaries:** an elapsed time exactly at a phase end selects the next phase. Laps are recorded only while running; each split is measured from the previous lap.
- **Formatting:** Stopwatch uses floor-rounded centiseconds; the primary countdown display uses ceiling seconds. Hours appear only when needed. Preserve tested rounding behavior.
- **Phase plans:** Stopwatch has no phases. Countdown has one phase and cannot start at zero total duration. Pomodoro alternates focus and breaks, with a long break after the final focus round. Intervals optionally include preparation, then work/rest phases, with no rest after the final work phase.
- **Settings ranges:** countdown minutes `0..240`, seconds `0..59`; Pomodoro focus `1..120`, short break `1..60`, long break `1..120`, rounds `1..12`; interval prepare `0..600`, work/rest `1..3600`, rounds `1..50`.
- **Persistence:** retain the legacy key `timer-lab:v1` unless an explicit migration is requested. Persist only `{ settings, soundEnabled, customPresets }`; do not routinely persist active sessions or laps. Normalize malformed input, clone nested objects, cap custom presets at 30, cap names at 40 characters, and force loaded custom presets to `builtIn: false`.
- **Preference writes (multi-tab):** `App.tsx` commits every preference change through `commitPreferences(updater)`, which calls `updateStoredPreferences(current, updater, knownRaw)` outside React state updaters. Updaters must stay pure (no ids, audio, or storage I/O inside them) because Strict Mode invokes them twice. The stored payload becomes the merge base only when it differs from the payload this tab last read or wrote; this picks up other tabs' changes without reverting local edits whose writes failed. `storage` events replace in-memory preferences. A running or paused duration timer uses a settings snapshot frozen at start, so external edits take effect after reset.
- **Time dial fallback:** `src/components/clockLayout.ts` decides between the framed and unframed dial with a pure, hysteresis-stable fit model. It uses only inputs that do not change with the layout (hero width, viewport, text zoom, options). Do not base this decision on measurements of the rendered dial; that caused a React update-depth crash (`#185`).
- **Browser safety:** keep localStorage, audio, fullscreen, keyboard, and download side effects in React/browser layers. Guard unavailable or restricted browser APIs.

## 5. Infrastructure and operational boundaries

- The CDK stack creates a private, encrypted S3 bucket with `RETAIN`, a CloudFront distribution with OAC and HTTPS redirect, optional Route 53 A/AAAA aliases, and deployment outputs.
- `cdk/bin/aika.ts` expects a production `dist/` build and a certificate context value. The detailed resource IDs and commands live in `cdk/README.md`; do not copy credentials or account-specific identifiers into new documentation.
- Git authorization and AWS authorization are different. A Git commit/push never implies permission to run `cdk deploy`, `cdk destroy`, cache invalidation, DNS changes, or other AWS mutations.
- Future versioning uses Semantic Versioning (`MAJOR.MINOR.PATCH`) and new `vX.Y.Z` GitHub Releases without rewriting published tags (`v1.0.0`, `v1.1.0`, `v1.1.1`, `v1.2.0`).

## 6. Audit findings and repair status

All P0, P1, and P3 findings (`F-01`–`F-08`, `F-10`) from the `v1.0.0` audit have been resolved with automated regression coverage and shipped in `v1.1.0`–`v1.1.1`; only optional CloudFront hardening items in `F-09` remain open.

### P0 — release/verification blocker (resolved)

- **F-01 — numeric setting labels (resolved):** [src/components/NumberSetting.tsx](../src/components/NumberSetting.tsx) now uses explicit `useId()` `<label htmlFor>` + `aria-describedby` unit association. All UI and unit tests pass (`npm test` green).

### P1 — functional, state, and UX findings (resolved)

| ID   | Finding                                                                                                                                     | Resolution & verification                                                                                                                                                                                                                                                                                                                           |
| :--- | :------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-02 | Controlled number inputs reject clearing the final digit, making editing awkward.                                                           | Resolved in [NumberSetting.tsx](../src/components/NumberSetting.tsx): transient focused `draft` string with live in-range updates and clamp/restore on blur or Enter (`tests/number-setting.test.tsx`).                                                                                                                                             |
| F-03 | Preset/mode actions can bypass the running/paused edit lock and replace unrelated mode settings.                                            | Resolved in [storage.ts](../src/domain/storage.ts) (`applyPresetSettings` merges only the preset's mode), [PresetsPanel.tsx](../src/components/PresetsPanel.tsx), and [App.tsx](../src/App.tsx): preset apply buttons are locked while running/paused while sidebar mode switching remains instant (`tests/storage.test.ts`, `tests/app.test.tsx`). |
| F-04 | Resetting the session in an effect can briefly evaluate an old session against new phases, causing stale UI or a phantom completion signal. | Resolved in [useTimer.ts](../src/hooks/useTimer.ts): synchronous derived reset keyed by deterministic `mode` + phase signature (`tests/useTimer.test.ts`).                                                                                                                                                                                          |
| F-05 | The keyboard handler ignores `R` and `L` while a button has focus after mouse interaction.                                                  | Resolved in [App.tsx](../src/App.tsx): `R` and `L` work when a button has focus, `Space` keeps native button behavior and guards zero-duration countdowns, and `Escape` closes mobile nav (`tests/app.test.tsx`).                                                                                                                                   |
| F-06 | AudioContext creation outside a user gesture can remain suspended on mobile/Safari.                                                         | Resolved in [audio.ts](../src/adapters/audio.ts) and [App.tsx](../src/App.tsx): lazily unlocked shared `AudioContext` singleton via `unlockAudio()` on start/resume/unmute (`tests/audio.test.ts`).                                                                                                                                                 |
| F-07 | The 40 ms interval runs while idle, paused, or completed, causing unnecessary full-tree renders.                                            | Resolved in [useTimer.ts](../src/hooks/useTimer.ts): 40 ms refresh interval runs only while `status === "running"`, plus `visibilitychange` settlement (`tests/useTimer.test.ts`).                                                                                                                                                                  |

### P2 — accessibility, performance, and infrastructure hardening

- **F-08 (resolved):** Stopwatch caption now reflects `MINUTES · SECONDS · CENTISECONDS` under 1h and `HOURS · MINUTES · SECONDS · CS` at 1h+ with `role="timer"` in [TimerDial.tsx](../src/components/TimerDial.tsx) (`tests/timer-dial.test.tsx`); mobile nav exposes `aria-expanded`, `aria-controls`, `Escape` dismissal, and off-canvas `visibility: hidden` ([Topbar.tsx](../src/components/Topbar.tsx), [Sidebar.tsx](../src/components/Sidebar.tsx), [responsive.css](../src/styles/responsive.css)); sidebar mode buttons expose `MODES[id].description` via `title`.
- **F-09 (in progress):** SVG favicon (`public/favicon.svg`), installable offline-first PWA (`public/manifest.webmanifest`, `icon-192.png`, `icon-512.png`, build-time precaching `dist/sw.js`), split S3 `Cache-Control` headers in `.github/workflows/release.yml`, and the `dist/index.html` pre-synth guard in `cdk/bin/aika.ts` are implemented. Remaining optional hardening: CloudFront custom error responses and a self-only CSP header.

### P3 — documentation and maintainability debt (resolved)

- **F-10 (resolved):** Agent rules, README, knowledge bank, orchestration guide, and CDK runbook are calibrated to the live **Aika Viestin** (`https://aika.viest.in`) identity; package metadata (`aika-viestin@1.2.0`, `aika-infra@1.2.0`) and sidebar version (`v1.2.0`) are aligned; Prettier is pinned in `devDependencies`; and styles use semantic tokens in `src/styles/tokens.css`.

## 7. Agent tooling and remaining CI improvements

**Implemented:**

- Pinned Prettier (`devDependencies`) with `.prettierignore`, plus root scripts `format`, `format:check`, `check:cdk`, `test:cdk`, `verify`, and `wt`.
- Extracted thin browser adapters (`src/adapters/*`), modular UI components (`src/components/*`), and tokenized modular stylesheets (`src/styles/tokens.css`, `layout.css`, `timer.css`, `panels.css`, `responsive.css`).
- Added parallel worktree lifecycle/lease orchestration (`scripts/worktree.mjs`, `docs/ORCHESTRATION.md`, `docs/templates/worker-brief.md`, `workflows/parallel_worktrees.py`).
- Expanded Vitest coverage across `tests/number-setting.test.tsx`, `tests/useTimer.test.ts`, `tests/audio.test.ts`, `tests/timer-dial.test.tsx`, `tests/storage.test.ts`, `tests/csv.test.ts`, and `tests/app.test.tsx`.
- Added CDK assertion tests (`cdk/test/aika-stack.test.ts`), `dist/index.html` pre-synth guard, least-privilege GitHub OIDC role (`GitHubDeployRole`), and GitHub Actions workflows (`.github/workflows/ci.yml` and `.github/workflows/release.yml`).

**Active external setup:**

- `AikaStack` is deployed in AWS with `aika-viestin-github-deploy` and the GitHub `production` Environment is configured for `v*` tag releases (per [cdk/README.md](../cdk/README.md)). Note that this repository uses Git SHA-256 object formatting, so workflows use `actions/checkout@v7`.

## 8. Forward roadmap (post-`v1.3.0`)

1. **Completed (`v1.1.0`–`v1.3.0`):** Baseline repair (`F-01`–`F-08`, `F-10`), modular UI/CSS/adapters, parallel worktree orchestration, `npm run verify` (`74` Vitest + `2` CDK tests), CI, live OIDC release pipeline, SVG favicon, offline-first PWA, full HTML/OG/JSON-LD metadata, **Time Remaining to Timestamp** mode (`v1.2.0`), and **Time** wall-clock screensaver mode (`v1.3.0`).
2. **Remaining platform hardening (`F-09`):** CloudFront self-only Content-Security-Policy (CSP) header and custom error responses.
3. **Future UX candidates (`v1.4.0+`):** Optional features below awaiting product decisions.

## 9. Shipped features vs. candidate ideas

- **Shipped in `v1.3.0`:** **Time** (`clock`) mode — ambient wall-clock screensaver displaying current local time (`24-hour` toggle, optional seconds & date, friendly timezone labels, ISO week, day-of-year, DST-safe day progress, 24-hour machine-readable `<time dateTime>`, pure hysteresis-stable unframed fallback for enlarged text/small viewports, borderless fullscreen screensaver with focus management & WCAG AA ambient controls, and cross-tab `timer-lab:v1` preference sync).
- **Shipped in `v1.2.0`:** **Time Remaining to Timestamp** mode — live countdown to any local or DST-disambiguated offset timestamp (with dynamic Next New Year, Next Christmas, and `+1 hour` quick targets, multi-day breakdown, non-negative clamping, synchronous reactivation clock refresh, invalid-draft preset protection, completion chime, and `timer-lab:v1` backward compatibility).
- **Candidate ideas (require separate product decision):** dynamic browser tab `<title>`, Screen Wake Lock during active sessions, human-readable preset summaries, best/slowest lap badges, richer audio cues / optional browser notifications, shareable stateless preset URLs, and optional phase skip or `+1 min` controls. Specify behavior, accessibility, persistence, and tests before implementing any candidate idea.

## 10. House rules for adding features

1. Read `AGENTS.md`, this knowledge bank, the relevant source, and its tests before editing.
2. Preserve the local-first/no-backend boundary and the timer/storage invariants unless the user explicitly requests a migration or behavior change.
3. Keep timing calculations pure and deterministic; keep browser side effects in React/browser adapters rather than the domain.
4. Make the smallest coherent change, use existing dependencies and conventions, and add regression tests for new behavior and edge cases.
5. Preserve accessible names and keyboard behavior, responsive layouts, focus styles, and reduced-motion support.
6. Update relevant documentation when architecture, commands, storage, or operational boundaries change. Do not leave benchmark instructions or unverified claims presented as current facts.
7. Treat audit items and roadmap ideas as proposals until a maintainer approves the work. Do not deploy or release a fix merely because it was recorded here.
8. Never commit generated dependencies, build output, context output, or secrets. Review the diff before any authorized Git operation.

## 11. Verification and release/deployment runbook

From the repository root:

```bash
npm run verify                # canonical gate: format:check + check + check:cdk + test + test:cdk + build
npm run format                # format with pinned Prettier
npm run check                 # strict application TypeScript
npm run check:cdk             # CDK TypeScript
npm test                      # Vitest domain, adapter, and UI tests
npm run test:cdk              # CDK infrastructure assertion tests
npm run build                 # typecheck + Vite production build
npm run preview               # optional local production preview
npm run wt -- --help          # parallel worktree lifecycle & lease CLI
```

Re-run `npm run verify` after changes and report any failures honestly. `.github/workflows/ci.yml` enforces `npm run verify` on pushes and PRs without AWS mutations; `.github/workflows/release.yml` deploys only published releases after manual `production` environment approval.

For a real AWS update, follow `cdk/README.md` and require separate explicit approval: build fresh `dist/`, review `cdk synth`/`cdk diff`, deploy, and verify the public site. A tag, GitHub release, force-push, history rewrite, or AWS deployment/destruction is never implied by `GO!`.

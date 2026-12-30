# Aika Viestin — Knowledge Bank

> Consolidated from the supplied Gemini 4 Carbon audit and local verification on 2026-12-30. This document is a maintenance reference, not a claim that every finding has been fixed. Re-read the relevant code and tests before acting. For forward-looking development, backlog, and delivery principles, see [DEVELOPMENT.md](DEVELOPMENT.md).

## 1. Identity and current state

- **Product:** Aika Viestin, a local-first timer workspace with Stopwatch, Countdown, Pomodoro, and Intervals modes.
- **Repository:** `git@github.com:Digitanalogik/aikaviestin.git`, branch `main`.
- **Live site:** [https://aika.viest.in/](https://aika.viest.in/).
- **Release:** annotated tag `v1.0.0` and a GitHub release were created at commit `9a5c9ff`.
- **Runtime:** Node.js `>=22.12.0`, npm, React 19, strict TypeScript, Vite 6, Vitest 5/jsdom, Testing Library, lucide-react, and plain CSS.
- **Infrastructure:** AWS CDK 2.280; Vite `dist/` is uploaded to a private S3 bucket behind CloudFront with OAC. Route 53 provides the `aika.viest.in` aliases; the existing `*.viest.in` ACM certificate is in `us-east-1`, while the stack runs in `eu-north-1`.
- **Product boundaries:** no backend, accounts, tracking, or remote timer data. Active sessions and laps are ephemeral; settings, sound preference, and custom presets are local.
- **Known metadata drift:** the root package is still named `timer-lab` at `0.1.0`, the sidebar shows `v0.1`, the CDK package is `aika-infra` at `1.0.0`, and the Git tag/release is `v1.0.0`. Do not silently “fix” these during an unrelated feature.

## 2. End-to-end mental map

```text
Browser UI (src/App.tsx -> src/components/*)
  -> src/hooks/useTimer.ts -> src/domain/timer.ts (pure calculations)
  -> src/domain/storage.ts -> localStorage (timer-lab:v1)
  -> src/adapters/* (Web Audio, CSV export, fullscreen) & keyboard listeners

Vite production build -> dist/ -> CDK BucketDeployment -> private S3
                                      -> CloudFront + OAC -> Route 53 -> aika.viest.in
```

The 40 ms loop in `useTimer.ts` is a refresh/settlement schedule, **not** the clock source. Elapsed time always comes from monotonic `performance.now()` values passed into pure domain functions.

## 3. Module and file inventory

| Path                                           | Responsibility and boundary                                                                                                                    |
| :--------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/domain/timer.ts`                          | Pure types, settings, phase plans, session transitions, elapsed time, laps, and formatting. No React or DOM imports.                           |
| `src/domain/storage.ts`                        | localStorage adapter, settings normalization, built-in presets, and custom-preset limits.                                                      |
| `src/hooks/useTimer.ts`                        | React bridge: memoized phases, monotonic sampling, completion settlement, and session reset on plan changes.                                   |
| `src/App.tsx`                                  | Thin top-level UI coordinator: preferences, keyboard shortcuts, sound trigger, and panel wiring. Keep calculations in the domain.              |
| `src/modes.ts`                                 | Mode display metadata and phase-kind labels.                                                                                                   |
| `src/adapters/*`                               | Isolated browser adapters (`audio.ts`, `csv.ts`, `fullscreen.ts`).                                                                             |
| `src/components/*`                             | Modular UI panels (`NumberSetting`, `Sidebar`, `Topbar`, `TimerDial`, `SettingsPanel`, `PresetsPanel`, `SessionTimeline`).                     |
| `src/styles/*`                                 | Modular CSS entrypoint (`app.css`) importing `tokens.css`, `layout.css`, `timer.css`, `panels.css`, and `responsive.css` (1150/850/680/390px). |
| `src/main.tsx`, `index.html`, `vite.config.ts` | React mount, HTML entry, React plugin, and Vitest jsdom configuration.                                                                         |
| `tests/`                                       | Deterministic domain, adapter, and Testing Library interaction tests.                                                                          |
| `scripts/worktree.mjs`                         | Parallel worktree lifecycle, exclusive write-scope lease auditing, and coordinator integration CLI (`npm run wt`).                             |
| `workflows/parallel_worktrees.py`              | Reusable Antigravity `run_workflow` fan-out script for parallel worktree orchestration.                                                        |
| `cdk/bin/aika.ts`                              | CDK entrypoint, context validation, stack environment, domain, certificate, and `dist/` path.                                                  |
| `cdk/lib/aika-stack.ts`                        | S3 retention/privacy, CloudFront/OAC, bucket deployment, Route 53 aliases, and outputs.                                                        |
| `cdk/README.md`                                | Infrastructure runbook, deployment commands, outputs, verification, and troubleshooting.                                                       |
| `docs/KNOWLEDGE_BANK.md`                       | This consolidated architecture, audit, and roadmap reference.                                                                                  |
| `docs/ORCHESTRATION.md`                        | Parallel worktree orchestration protocol, ownership leases, and coordinator integration guide.                                                 |
| `AGENTS.md`                                    | Concise operational contract for AI agents and human maintainers.                                                                              |

## 4. Domain and persistence invariants

- **Time:** use `performance.now()` and explicit `nowMs` parameters. Never count interval ticks or use `Date.now()` for elapsed time. Catch up correctly after hidden-tab throttling or delays spanning multiple phases.
- **State:** `idle -> running -> paused -> running` must exclude paused time. Completion clamps elapsed time to the total; remaining time never becomes negative. Reset creates a new session, and completed sessions cannot be restarted through `startSession`.
- **Boundaries:** an elapsed time exactly at a phase end selects the next phase. Laps are recorded only while running; each split is measured from the previous lap.
- **Formatting:** Stopwatch uses floor-rounded centiseconds; the primary countdown display uses ceiling seconds. Hours appear only when needed. Preserve tested rounding behavior.
- **Phase plans:** Stopwatch has no phases. Countdown has one phase and cannot start at zero total duration. Pomodoro alternates focus and breaks, with a long break after the final focus round. Intervals optionally include preparation, then work/rest phases, with no rest after the final work phase.
- **Settings ranges:** countdown minutes `0..240`, seconds `0..59`; Pomodoro focus `1..120`, short break `1..60`, long break `1..120`, rounds `1..12`; interval prepare `0..600`, work/rest `1..3600`, rounds `1..50`.
- **Persistence:** retain the legacy key `timer-lab:v1` unless an explicit migration is requested. Persist only `{ settings, soundEnabled, customPresets }`; do not routinely persist active sessions or laps. Normalize malformed input, clone nested objects, cap custom presets at 30, cap names at 40 characters, and force loaded custom presets to `builtIn: false`.
- **Browser safety:** keep localStorage, audio, fullscreen, keyboard, and download side effects in React/browser layers. Guard unavailable or restricted browser APIs.

## 5. Infrastructure and operational boundaries

- The CDK stack creates a private, encrypted S3 bucket with `RETAIN`, a CloudFront distribution with OAC and HTTPS redirect, optional Route 53 A/AAAA aliases, and deployment outputs.
- `cdk/bin/aika.ts` expects a production `dist/` build and a certificate context value. The detailed resource IDs and commands live in `cdk/README.md`; do not copy credentials or account-specific identifiers into new documentation.
- Git authorization and AWS authorization are different. A Git commit/push never implies permission to run `cdk deploy`, `cdk destroy`, cache invalidation, DNS changes, or other AWS mutations.
- Future versioning should use Semantic Versioning (`MAJOR.MINOR.PATCH`) and `vX.Y.Z` tags. The existing `v1.0.0` tag/release and root package metadata drift are recorded above.

## 6. Audit findings and repair backlog

The supplied audit is a triage list, not a set of completed changes. F-01 was reproduced locally; the remaining items should be revalidated before implementation.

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
- **F-09 (open):** consider a favicon and offline PWA support, explicit S3 cache/error-response behavior, a self-only CSP, and a pre-deploy guard that verifies a fresh `dist/index.html`. AWS identifiers in the existing runbook are operational metadata, not secrets to copy into new docs; retain appropriate billing and IAM guardrails.

### P3 — documentation and maintainability debt

- **F-10:** the original agent guide predates the CDK app; the original README contained obsolete benchmark/offline notes; root package/version/sidebar/tag metadata diverges; CSS uses many hardcoded colors; Prettier is unpinned and an ESLint directive exists without ESLint. The documentation updates in this change address the guide/README drift, but code and metadata alignment remain separate tasks.

## 7. Agent tooling and remaining CI improvements

**Implemented:**

- Pinned Prettier (`devDependencies`) with `.prettierignore`, plus root scripts `format`, `format:check`, `check:cdk`, `test:cdk`, `verify`, and `wt`.
- Extracted thin browser adapters (`src/adapters/*`), modular UI components (`src/components/*`), and tokenized modular stylesheets (`src/styles/tokens.css`, `layout.css`, `timer.css`, `panels.css`, `responsive.css`).
- Added parallel worktree lifecycle/lease orchestration (`scripts/worktree.mjs`, `docs/ORCHESTRATION.md`, `docs/templates/worker-brief.md`, `workflows/parallel_worktrees.py`).
- Expanded Vitest coverage across `tests/number-setting.test.tsx`, `tests/useTimer.test.ts`, `tests/audio.test.ts`, `tests/timer-dial.test.tsx`, `tests/storage.test.ts`, `tests/csv.test.ts`, and `tests/app.test.tsx`.
- Added CDK assertion tests (`cdk/test/aika-stack.test.ts`), `dist/index.html` pre-synth guard, least-privilege GitHub OIDC role (`GitHubDeployRole`), and GitHub Actions workflows (`.github/workflows/ci.yml` and `.github/workflows/release.yml`).

**Still pending (external AWS / GitHub activation):**

- Deploy the updated CDK stack (with explicit approval) to provision `aika-viestin-github-deploy` in AWS, and configure the `production` GitHub Environment with required reviewers and outputs per [cdk/README.md](../cdk/README.md).

## 8. Execution roadmap

1. **Baseline repair:** resolve F-01 first, then triage F-02 through F-07; calibrate docs and formatting. Do not claim a green suite until `npm test` passes.
2. **Agent and CI architecture:** add the proposed verification gate, CI, test coverage, component/adapter boundaries, and design tokens.
3. **Human UX and infrastructure polish:** consider dynamic titles, wake lock, favicon/PWA, richer audio/notifications, shareable preset links, lap insights, cache/CSP hardening, and stale-build protection.

## 9. Candidate human features — require a product decision

The audit also suggests dynamic browser titles, screen wake lock during active sessions, an installable offline PWA and favicon, richer audio cues and optional notifications, shareable stateless preset URLs, preset summaries, best/slowest lap badges, and optional phase skip or `+1 min` controls. These are ideas, not approved requirements. Specify behavior, accessibility, persistence, and tests before implementing them.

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

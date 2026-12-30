# Aika Viestin — Development, Backlog & Delivery Principles

> Living roadmap, backlog, and delivery policy for **Aika Viestin** (`https://aika.viest.in/`), current as of release **`v1.3.0`**. Historical audit context lives in `docs/carbon_mental_map.md` (snapshot from `v1.0.0` at `9a5c9ff`). This document governs engineering policy and backlog prioritization; it does not authorize a commit, push, release, or AWS mutation.

## 1. Engineering principles

1. **Protect the product contract.** Aika Viestin remains local-first, with no backend, accounts, tracking, or remote timer data. Preserve monotonic `performance.now()` timing for duration modes, pure domain calculations, phase ordering, formatting, the `timer-lab:v1` storage key, and ephemeral active sessions/laps unless a migration or explicit feature spec says otherwise.
2. **Keep `npm run verify` green as a non-negotiable gate.** Every release candidate must pass Prettier formatting, strict application TypeScript, CDK TypeScript, Vitest (`npm test`), CDK assertion tests (`npm run test:cdk`), and the Vite production build (`npm run build`) on the same SHA.
3. **Keep changes small and reversible.** Prefer one coherent behavior change with focused regression tests over broad rewrites. A refactor must not silently change timer, storage, accessibility, or deployment behavior.
4. **Respect boundaries.** Keep React/DOM and browser side effects out of `src/domain/`; keep UI-side timekeeping out of the domain; keep AWS mutations out of ordinary application changes and CI.
5. **Treat accessibility and keyboard behavior as behavior.** Preserve exact accessible names, focus styles, native button behavior, responsive navigation, and reduced-motion support. Add interaction tests when changing controls.
6. **Use evidence, not audit labels, to close work.** Re-read the relevant code and tests, reproduce the issue, define acceptance criteria, and link the result. Audit findings and unapproved roadmap ideas are not automatic instructions.
7. **Reduce blast radius.** Build once for a release, deploy only the exact verified tag SHA, require manual approval in the `production` GitHub Environment, prevent overlapping deployments, and maintain a documented rollback path.
8. **Keep context current.** Update the relevant docs when architecture, commands, storage, or operational policy changes. Do not rewrite the historical audit (`docs/carbon_mental_map.md`).

## 2. Context and source of truth

- `docs/carbon_mental_map.md`: frozen historical audit snapshot (`v1.0.0` at `9a5c9ff`); useful historical baseline, not live status.
- `docs/KNOWLEDGE_BANK.md`: curated architecture, invariants, resolved audit record, and feature reference; update it when the system changes.
- `docs/DEVELOPMENT.md`: forward-looking development principles, roadmap, approved backlog, and live CI/CD delivery policy (this document).
- `docs/ORCHESTRATION.md`: distributed parallel worktree orchestration rules, exclusive write-scope leases, and coordinator integration protocol.
- `AGENTS.md`: operational rules for AI agents and human maintainers, including `GO!` and AWS boundaries.
- GitHub Issues, Releases, and code/tests: authoritative records of active work and shipped behavior.

## 3. Roadmap & milestone status

| Phase                                          | Status (as of `v1.3.0`) | Scope & delivered milestones                                                                                                                                                                                                                                                                                                 | Exit gate                                                                                                                                  |
| :--------------------------------------------- | :---------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| **0 — Stabilize the baseline**                 | **Complete (`v1.1.0`)** | Resolved F-01, pinned Prettier, added `npm run verify`, and activated `.github/workflows/ci.yml` (`actions/checkout@v7` for Git SHA-256, zero AWS access).                                                                                                                                                                   | App & CDK typechecks, tests, formatting, and production build pass locally and in CI on the same SHA.                                      |
| **1 — Correctness and UX**                     | **Complete (`v1.1.0`)** | Resolved F-02 through F-08 with regression tests (number input editing, preset lock + mode-scoped apply, synchronous derived reset, shortcuts + `00:00` Space guard, unlocked audio, running-only loop, dial caption, mobile nav A11y).                                                                                      | Zero known P0/P1 regressions; boundary and interaction suites pass (`74/74` Vitest tests).                                                 |
| **2 — Maintainability and platform hardening** | **In progress**         | Delivered: modular UI/adapters/styles, semantic design tokens, parallel worktree CLI/workflow, CDK assertion tests, `dist/index.html` guard, SVG favicon, offline PWA, and split S3 cache headers (`v1.1.1`). Remaining: CloudFront CSP & custom error responses (`F-09`).                                                   | Changes remain independently testable with CDK assertions; infrastructure diffs reviewed before deploy.                                    |
| **3 — Automated release delivery**             | **Complete (`v1.1.0`)** | Live `.github/workflows/release.yml` using least-privilege CDK OIDC role (`aika-viestin-github-deploy` pinned to GitHub immutable subject) gated by `production` Environment approval; verified live on `v1.1.0`–`v1.2.0`.                                                                                                   | Release deploys exact verified tag SHA after manual approval and passes `https://aika.viest.in/` smoke test; ordinary pushes never deploy. |
| **4 — Product capabilities (`v1.2.0+`)**       | **Active (`v1.3.0`)**   | **Shipped in `v1.2.0`:** **Time Remaining to Timestamp** mode. **Shipped in `v1.3.0`:** **Time** (ambient wall-clock screensaver) mode with pure hysteresis-stable dial layout, cross-tab `storage` sync, DST-safe day progress, async fullscreen handling, and `74` Vitest tests. Remaining candidate ideas await approval. | Each feature ships with explicit domain/UI/persistence specs, deterministic tests, accessibility review, and updated docs.                 |

## 4. Backlog management

### Issue policy

- Create one focused issue or worktree slice per independently deliverable concern rather than one monolithic "implement the roadmap" task.
- Use clear labels (`bug`, `accessibility`, `performance`, `infrastructure`, `deployment`, `docs`, `feature`, `release-blocker`).
- Priority meanings: **P0** = broken verification or production safety risk; **P1** = correctness, state, or data-loss risk; **P2** = hardening, UX, or approved feature delivery; **P3** = maintenance/documentation debt.
- Close work only with passing verification evidence (`npm run verify`) and updated docs where architecture or behavior changed.
- Keep unapproved candidate ideas clearly separated from approved backlog decisions. Never rewrite published semantic-version tags (`v1.0.0`, `v1.1.0`, `v1.1.1`, `v1.2.0`, `v1.3.0`).

### Audit triage status (from `v1.0.0` audit)

| ID        | Status                           | Shipped / remaining scope                                                                                                                                                                             |
| :-------- | :------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-01      | **Resolved (`v1.1.0`)**          | Explicit `<label htmlFor>` + `aria-describedby` in `NumberSetting.tsx`.                                                                                                                               |
| F-02–F-07 | **Resolved (`v1.1.0`)**          | Input editing, preset lock + mode-scoped apply, sync `useTimer` reset, shortcuts, unlocked audio, running-only loop.                                                                                  |
| F-08      | **Resolved (`v1.1.0`)**          | Stopwatch caption + `role="timer"`, mobile nav A11y (`aria-expanded`, `Escape`, off-canvas `visibility`), mode tooltips.                                                                              |
| F-09      | **Partially done (`v1.1.1`)**    | Done: SVG favicon, offline PWA (`sw.js`, `manifest.webmanifest`, icons), split S3 `Cache-Control`, `dist/` pre-synth guard. Remaining: CloudFront self-only CSP header and custom 404/error response. |
| F-10      | **Resolved (`v1.1.0`–`v1.1.1`)** | Aligned `aika-viestin` metadata (`1.1.1`), pinned Prettier, semantic CSS tokens, full docs + HTML/OG/JSON-LD metadata.                                                                                |
| CI/CD     | **Resolved (`v1.1.0`)**          | Live `ci.yml` + release-only OIDC `release.yml` + CDK `GitHubDeployRole` + CDK assertions (`test:cdk`).                                                                                               |

## 5. GitHub Actions and AWS delivery model (live)

### Active workflows and architecture

- **`.github/workflows/ci.yml`** runs on pushes to `main` and pull requests (`actions/checkout@v7` for this Git SHA-256 repository, `permissions: contents: read`, zero AWS credentials). It installs root + CDK dependencies and runs `npm run verify`.
- **`.github/workflows/release.yml`** runs **only** on `release: [published]`:
  1. `verify-and-build` validates semantic version format (`^vMAJOR.MINOR.PATCH$`), checks out the exact release tag via `actions/checkout@v7`, runs `npm run verify`, confirms `dist/index.html`, and uploads the verified `dist/` artifact.
  2. `deploy-production` requires manual approval in the `production` GitHub Environment (tag rule `v*`), runs under non-canceling `concurrency: production-deploy`, authenticates to AWS via OIDC (`aika-viestin-github-deploy` pinned to GitHub's immutable subject `repo:Digitanalogik@45005414/aikaviestin@1517287422:environment:production`), syncs hashed `dist/assets/*` (`public,max-age=31536000,immutable`) and root files including `index.html` and `sw.js` (`no-cache,must-revalidate`), creates and waits for a `/*` CloudFront invalidation, and runs an HTTP 200 + title smoke test against `https://aika.viest.in/`.
- **Infrastructure changes (`cdk/`):** remain human-reviewed `cdk diff` + `cdk deploy` operations with explicit approval; GitHub Actions only syncs static content and invalidates CloudFront.
- **In-place delivery note:** the S3/CloudFront setup performs an in-place content update (uploading new hashed assets before updating `index.html` and pruning old assets). Rollback is performed by redeploying a previous approved release artifact; never use `cdk destroy` as a rollback (the S3 bucket uses `RETAIN`).

### Event policy

| Event                                            | Verification CI                             | AWS production mutation                                |
| :----------------------------------------------- | :------------------------------------------ | :----------------------------------------------------- |
| Pull request                                     | Required (`ci.yml`)                         | Never                                                  |
| Push to a feature branch or `main`               | Required (`ci.yml`)                         | Never                                                  |
| Tag creation without publishing a GitHub Release | Optional                                    | Never                                                  |
| Published GitHub Release (`vMAJOR.MINOR.PATCH`)  | Required for the exact release SHA          | Allowed only after `production` Environment approval   |
| Infrastructure change (`cdk/`)                   | `npm run verify` (`check:cdk` + `test:cdk`) | Explicit local `cdk diff` + approved `cdk deploy` only |

## 6. Release checklist

Before publishing any new production release (`v1.1.2`, `v1.2.0`, etc.):

- [ ] The intended SHA passes `npm run verify` locally and in `CI Verification` (formatting, app + CDK TypeScript, Vitest, CDK assertions, Vite build).
- [ ] Package versions (`package.json`, `cdk/package.json`, lockfiles), sidebar version badge (`src/components/Sidebar.tsx`), and docs are aligned for the target version.
- [ ] A new unique semantic-version tag is chosen; published tags (`v1.0.0`, `v1.1.0`, `v1.1.1`, `v1.2.0`, `v1.3.0`) are never rewritten.
- [ ] If any `cdk/` infrastructure changed, `cdk diff` was reviewed and deployed separately before releasing.
- [ ] The `production` GitHub Environment gate is reviewed and approved after `verify-and-build` succeeds.
- [ ] Live endpoints (`/`, `/favicon.svg`, `/manifest.webmanifest`, `/sw.js`) and smoke checks pass on `https://aika.viest.in/`.
- [ ] Backlog docs (`docs/DEVELOPMENT.md`, `docs/KNOWLEDGE_BANK.md`) are updated after release.

## 7. Active backlog & post-`v1.3.0` roadmap

### Shipped in `v1.3.0` — Time (Wall-Clock Screensaver)

> **Released (2026-12-30, `v1.3.0`):** Added **Time** (`clock`) mode with pure `viewClock` / ISO week / day-of-year / DST-safe `dayProgress` / 24-hour `isoDateTime` math, boundary-aligned `useClock` hook, pure hysteresis-stable `clockLayout.ts` responsive/zoom fit model, cross-tab `timer-lab:v1` merge + `storage` sync, async fullscreen adapter with accessible status feedback, keyboard focus & responsive mobile-drawer `inert` management, WCAG AA ambient controls, and `74` Vitest + `2` CDK tests.

### Shipped in `v1.2.0` — Time Remaining to Timestamp

> **Released (2026-12-30, `v1.2.0`):** Implemented and verified with `52` Vitest + `2` CDK tests and review hardening (synchronous reactivation clock refresh, DST-safe offset-qualified `+1 hour` targets, transient invalid-draft preset protection, dynamic New Year built-in preset, scrollable landscape sidebar, and constrained dial labels).

Design notes and invariants to preserve when implementing **Time Remaining to Timestamp**:

- **Pure domain boundary (`src/domain/timer.ts`):** Because this timer targets an absolute wall-clock instant (`targetEpochMs`), pure domain functions must accept an explicit `nowEpochMs: number` argument (never call `Date.now()` inside `src/domain/timer.ts`) so tests stay 100% deterministic across timezones, DST transitions, and leap years. Duration modes (`stopwatch`, `countdown`, `pomodoro`, `intervals`) must continue using monotonic `performance.now()`.
- **Boundary & completion rules:** Remaining time clamps at `0` (never negative); selecting a timestamp in the past shows a clear validation state or completed state rather than negative time.
- **Multi-day formatting:** Support long-horizon countdowns cleanly (e.g., `Days · Hours · Minutes · Seconds` for multi-day targets like Christmas 2027, transitioning smoothly into `HH:MM:SS` under 24 hours) without altering existing `formatTime()` behavior for the original four modes.
- **Local-first persistence (`timer-lab:v1`):** Remain backward compatible with existing `timer-lab:v1` storage (`normalizeSettings()` must safely default target-timestamp settings when older data is loaded); support quick target presets (e.g., next New Year, custom date/time + optional event label).
- **Testing & accessibility:** Add deterministic unit tests for exact midnight/year-change rollovers, multi-month targets, past timestamps, timezone/clock jumps, keyboard accessibility, and responsive layout.

### Remaining platform hardening (`F-09`)

1. **CloudFront Content-Security-Policy (CSP):** Add a custom `ResponseHeadersPolicy` in `cdk/lib/aika-stack.ts` with a strict self-only CSP (accounting cleanly for inline JSON-LD and timeline flex-grow styling) plus CDK assertion coverage in `cdk/test/aika-stack.test.ts`.
2. **CloudFront custom error responses:** Replace raw S3 XML `403 AccessDenied` responses on unknown paths with a clean fallback or 404 page.

### Unapproved candidate ideas (require separate product decision)

- Dynamic browser tab `<title>` showing active countdown/phase progress.
- Screen Wake Lock API (`src/adapters/wakeLock.ts`) during active sessions on mobile/tablets.
- Human-readable preset summaries (e.g. `25/5/15m × 4`) in `PresetsPanel.tsx`.
- Stopwatch fastest/slowest lap highlights when `laps.length >= 3`.
- Richer multi-tone Web Audio cues and opt-in browser `Notification` alerts.
- Shareable stateless preset URLs (`#mode?...`) and optional phase skip / `+1 min` nudges.

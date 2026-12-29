# AGENTS.md

## Project overview

Aika Viestin is a local-first, responsive single-page app with four modes: Stopwatch, Countdown, Pomodoro, and Intervals. Its deployment target is `https://aika.viest.in`. It uses React, TypeScript, Vite, plain CSS, and browser APIs; there is no backend, account system, or remote data source. Active timers and laps are deliberately not restored after a reload, while settings, sound preference, and custom presets are persisted locally.

## Stack and commands

- Use Node.js 22.12 or newer and npm. The package is ESM (`"type": "module"`).
- React 19, Vite 6, strict TypeScript, Vitest with jsdom, Testing Library, lucide-react, and global CSS are already in use. Do not introduce another framework, state manager, router, or backend without a clear requirement.
- Run commands from the repository root. Install dependencies with `npm install` when needed.
- `npm run dev` starts Vite; `npm run check` runs TypeScript; `npm test` runs Vitest; `npm run build` runs the production build.
- Format with Prettier, which is not currently a declared dependency: `npx --yes prettier --write .`. Verify with `npx --yes prettier --check .`.
- Do not edit `package-lock.json` manually or commit generated files such as `node_modules` and `dist`.

## Architecture and file map

- `src/domain/timer.ts`: pure timer domain model. Keep React and DOM dependencies out of this file. It owns timer types, settings, phase construction, elapsed-time calculations, state transitions, laps, and time formatting.
- `src/hooks/useTimer.ts`: React integration for the domain. It samples `performance.now()`, settles completed sessions, and resets the session when the mode or phase plan changes.
- `src/domain/storage.ts`: localStorage persistence, settings normalization, built-in presets, and custom-preset validation.
- `src/App.tsx`: UI and browser integration, including preferences, presets, keyboard shortcuts, audio, fullscreen, CSV export, and responsive layout. Keep timer calculations in the domain rather than adding them here.
- `src/styles/app.css`: global styling and responsive breakpoints. Preserve keyboard focus styles, mobile navigation, and reduced-motion support.
- `tests/`: Vitest domain tests and Testing Library interaction tests. Add tests beside the behavior being changed.
- `vite.config.ts`: React plugin and Vitest configuration; tests are included from `tests/**/*.test.ts` and `tests/**/*.test.tsx`.

## Timing and behavior invariants

- Use `performance.now()` for elapsed time. The 40 ms interval in `useTimer` is only a refresh/settlement schedule, never the source of elapsed time; it must catch up after background-tab throttling or a delay spanning several phases.
- Keep domain calculations in milliseconds and pass an explicit `nowMs` into pure functions so tests remain deterministic. Do not substitute `Date.now()` or count interval ticks.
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

## GitHub and `GO!` authorization

- GitHub is already configured as the `origin` remote: `git@github.com:Digitanalogik/aikaviestin.git` (SSH). The repository is currently on `main`; push to `origin main` unless the user specifies a different branch.
- The exact phrase `GO!` is explicit permission to stage every modified, deleted, and newly added project file, commit the changes, and push the commit to `origin`. Review the status and diff first, use `git add -A`, and exclude generated dependencies, build output, and secrets.
- Use a concise, descriptive commit message that identifies the substantive change, such as `docs: rebrand to Aika Viestin`, rather than a vague label such as `update`.
- Do not force-push, rewrite history, or push to another remote or branch without separate explicit approval. If there are no changes, do not create an empty commit.
- After a successful push, report the commit hash and destination. If the push fails, report the error and leave the commit local rather than attempting a destructive recovery.

## Change workflow

1. Read the relevant domain, hook, UI, and test files before editing.
2. Make the smallest coherent change and add or update regression tests for behavior changes.
3. Run Prettier, `npm run check`, and `npm test`; run `npm run build` when feasible. If dependencies cannot be installed or a check cannot run, report that limitation rather than claiming success.
4. Review the final diff and ensure unrelated files were not changed.

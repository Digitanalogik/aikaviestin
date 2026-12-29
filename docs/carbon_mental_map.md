# Aika Viestin — Knowledge Bank, Mental Map & Full Audit

**Repository:** `git@github.com:Digitanalogik/aikaviestin.git` (`main` @ tag `v1.0.0`, commit `9a5c9ff`)
**Live Target:** `https://aika.viest.in` (AWS CloudFront + private S3 OAC + Route 53 in `eu-north-1`, ACM wildcard cert in `us-east-1`)
**License:** MIT · **Runtime Baseline:** Node.js `>=22.12.0`, React 19, TypeScript 5.9, Vite 6, Vitest 5, AWS CDK 2.280

---

## 1. Executive Health Snapshot

| Check / Dimension | Command / Source | Status | Details |
| :--- | :--- | :--- | :--- |
| **App TypeScript** | `npm run check` (`tsc -b`) | **PASS** | Strict mode, `noUnusedLocals`, `noUnusedParameters` clean |
| **CDK TypeScript** | `cd cdk && npm run typecheck` | **PASS** | Node strip-types compatible (`erasableSyntaxOnly`) |
| **Unit & UI Tests** | `npm test` (`vitest run`) | **FAIL (12/14)** | `timer.test.ts` (10/10), `storage.test.ts` (1/1), **`app.test.tsx` (1/3 — 2 failing)** |
| **Formatting** | `npx prettier --check .` | **WARN (2 files)** | [README.md](file:///home/tatu/Code/AI/Timer/timer/README.md) and [aika.ts](file:///home/tatu/Code/AI/Timer/timer/cdk/bin/aika.ts) (missing trailing newline) |
| **Prod Bundle** | `dist/assets/` | **269 KB raw** | `253 KB` JS + `16 KB` CSS + `618 B` HTML (zero external requests) |
| **Codebase Size** | `git ls-files` | **6,689 LOC** | **3,421 LOC** excluding `package-lock.json` files (27 tracked files) |

> [!WARNING]
> **`npm test` currently fails on `main` (`v1.0.0`).** Two of three interaction tests in [app.test.tsx](file:///home/tatu/Code/AI/Timer/timer/tests/app.test.tsx#L11-L42) fail with `Unable to find a label with the text of: Minutes`. Because the initial prototype was authored offline before npm dependencies were installed, this accessibility/DOM bug shipped undetected and will trip up any AI agent verifying its own edits.

---

## 2. System Mental Map & Context Calibration

### 2.1 End-to-End Architecture

```mermaid
flowchart TD
    subgraph Browser["Browser Runtime (Zero Backend / Local-First)"]
        Perf["performance.now() Monotonic Clock"]
        LS["localStorage ('timer-lab:v1')"]
        Audio["Web Audio API (Sine Oscillator)"]
        FS["Fullscreen & Blob CSV Download"]
        Keys["Window Keydown ('Space', 'R', 'L')"]

        App["src/App.tsx (972 LOC)\nUI Shell, Controls, Side Effects"]
        Hook["src/hooks/useTimer.ts (56 LOC)\n40ms Refresh & Settlement Loop"]
        Store["src/domain/storage.ts (186 LOC)\nNormalization & Preset Bounds"]
        Domain["src/domain/timer.ts (330 LOC)\nPure Millisecond State & Phase Engine"]

        Perf --> Hook
        App --> Hook
        App --> Store
        Store <--> LS
        App --> Audio
        App --> FS
        Keys --> App
        Hook --> Domain
        Store --> Domain
        App --> Domain
    end

    subgraph Infra["Build & AWS Deployment (cdk/)"]
        Vite["Vite Build -> dist/"]
        CDK["cdk/bin/aika.ts & lib/aika-stack.ts"]
        S3["Private S3 Bucket (eu-north-1, RETAIN)"]
        CF["CloudFront Distribution + OAC + Security Headers"]
        R53["Route 53 A/AAAA Alias (aika.viest.in)"]
        ACM["ACM Wildcard Cert *.viest.in (us-east-1)"]

        Vite --> CDK
        CDK --> S3
        CDK --> CF
        CF --> S3
        R53 --> CF
        ACM --> CF
    end
```

### 2.2 Pure Domain Session State Machine

```mermaid
stateDiagram-v2
    [*] --> idle : newSession() / reset() / mode or plan change
    idle --> running : startSession(nowMs) [duration > 0]
    running --> paused : pauseSession(nowMs, phases) [elapsed < totalMs]
    paused --> running : startSession(nowMs) [accumulates elapsedBeforeRunMs]
    running --> running : recordLap(nowMs) [Stopwatch split from last lap]
    running --> completed : settleSession(nowMs, phases) / pauseSession [elapsed >= totalMs]
    paused --> idle : reset()
    running --> idle : reset()
    completed --> idle : reset()
```

### 2.3 Complete File & Module Inventory

| File | LOC | Role & Boundaries |
| :--- | ---: | :--- |
| [AGENTS.md](file:///home/tatu/Code/AI/Timer/timer/AGENTS.md) | 63 | Operational contract: invariants, architecture rules, `GO!` git push policy |
| [README.md](file:///home/tatu/Code/AI/Timer/timer/README.md) | 59 | Project overview, commands, CDK pointer, plus leftover benchmark disclaimers |
| [package.json](file:///home/tatu/Code/AI/Timer/timer/package.json) | 33 | Root manifest (`timer-lab@0.1.0`), scripts (`dev`, `build`, `preview`, `test`, `check`) |
| [vite.config.ts](file:///home/tatu/Code/AI/Timer/timer/vite.config.ts) | 10 | `@vitejs/plugin-react` + Vitest `jsdom` config covering `tests/**/*.test.{ts,tsx}` |
| [index.html](file:///home/tatu/Code/AI/Timer/timer/index.html) | 17 | SPA entry HTML (`lang="en"`, `#08111f` theme-color, mounts `/src/main.tsx`) |
| [main.tsx](file:///home/tatu/Code/AI/Timer/timer/src/main.tsx) | 10 | `React.StrictMode` root mount + global CSS import |
| [timer.ts](file:///home/tatu/Code/AI/Timer/timer/src/domain/timer.ts) | 330 | **Pure domain core.** Zero React/DOM imports. Types, `DEFAULT_SETTINGS`, `buildPhases`, `viewTimer`, transitions, `formatTime` |
| [storage.ts](file:///home/tatu/Code/AI/Timer/timer/src/domain/storage.ts) | 186 | `localStorage` adapter (`timer-lab:v1`), `normalizeSettings`, `BUILT_IN_PRESETS`, custom preset caps |
| [useTimer.ts](file:///home/tatu/Code/AI/Timer/timer/src/hooks/useTimer.ts) | 56 | React bridge: memoizes `phases`, samples `performance.now()` every 40 ms, settles completion |
| [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx) | 972 | Monolithic UI & browser integration (audio, shortcuts, fullscreen, CSV export, presets, layout) |
| [app.css](file:///home/tatu/Code/AI/Timer/timer/src/styles/app.css) | 1,107 | Global CSS, 4 responsive breakpoints (`1150px`, `850px`, `680px`, `390px`), `prefers-reduced-motion` |
| [timer.test.ts](file:///home/tatu/Code/AI/Timer/timer/tests/timer.test.ts) | 123 | 10 deterministic unit tests for transitions, phase sequences, boundaries, catch-up, rounding |
| [storage.test.ts](file:///home/tatu/Code/AI/Timer/timer/tests/storage.test.ts) | 16 | 1 unit test covering `normalizeSettings` clamping/fallbacks |
| [app.test.tsx](file:///home/tatu/Code/AI/Timer/timer/tests/app.test.tsx) | 57 | 3 RTL component tests (mode switching, zero-countdown validation, custom preset CRUD) |
| [cdk/bin/aika.ts](file:///home/tatu/Code/AI/Timer/timer/cdk/bin/aika.ts) | 41 | CDK app entrypoint executed natively via `node --experimental-strip-types` |
| [cdk/lib/aika-stack.ts](file:///home/tatu/Code/AI/Timer/timer/cdk/lib/aika-stack.ts) | 115 | `AikaStack`: private S3 (`RETAIN`), CloudFront OAC, `BucketDeployment` (`../dist`), Route 53 A/AAAA |
| [cdk/README.md](file:///home/tatu/Code/AI/Timer/timer/cdk/README.md) | 100 | Infrastructure runbook, live AWS resource IDs, deploy and cache-invalidation instructions |

### 2.4 Non-Negotiable Invariants Cheat Sheet (Calibration Reference)

1. **Time Source:** Elapsed time is **always** `elapsedBeforeRunMs + Math.max(0, nowMs - startedAtMs)` via `performance.now()`. Never count ticks or use `Date.now()`.
2. **Phase Boundaries & Clamping:** In [timer.ts](file:///home/tatu/Code/AI/Timer/timer/src/domain/timer.ts#L228-L250), phase selection uses strict `< end` (`elapsedMs === end` selects the **next** phase). Total elapsed clamps to `[0, totalMs]`; remaining time never goes negative.
3. **Phase Plan Formulas:**
   - **Stopwatch:** `[]` (0 phases; progress ring wraps every `60,000 ms`).
   - **Countdown:** 1 `countdown` phase (`minutes * 60 + seconds`, blocked in UI if `0s`; ranges: `0..240m`, `0..59s`).
   - **Pomodoro:** `2 * rounds` phases: `[focus, shortBreak] × (rounds - 1)` followed by `[focus, longBreak]` (`focus: 1..120m`, `shortBreak: 1..60m`, `longBreak: 1..120m`, `rounds: 1..12`).
   - **Intervals:** Optional `prepare` (only if `prepareSeconds > 0`, `round: 0`), then `work` (`1..rounds`) interleaved with `rest` (`1..rounds - 1`, **no rest after final work**) (`prepare: 0..600s`, `work: 1..3600s`, `rest: 1..3600s`, `rounds: 1..50`).
4. **Rounding Rules:** [formatTime](file:///home/tatu/Code/AI/Timer/timer/src/domain/timer.ts#L308-L329) **floor-rounds** `"centiseconds"` (`12349 ms -> 00:12.34`) for Stopwatch and **ceil-rounds** `"seconds"` (`1001 ms -> 00:02`, `999 ms -> 00:01`) for countdowns/totals. Hours appear only when `hours > 0`.
5. **Persistence Contract:** Storage key **must** remain `"timer-lab:v1"`. Persist only `{ settings, soundEnabled, customPresets }`. Active sessions and laps are **ephemeral by design**. Custom presets cap at `30` items and `40`-character names, forced to `builtIn: false` on load.

---

## 3. Full Audit Review — Bugs, Subtle Traps & Missing Pieces

### P0 — Broken on `HEAD` Right Now

#### F-01: `NumberSetting` implicit `<label>` breaks `npm test` and mangles screen-reader labels
- **Where:** [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L117-L140), [app.test.tsx](file:///home/tatu/Code/AI/Timer/timer/tests/app.test.tsx#L11-L42)
- **Mechanism:** `<label className="setting-field">` wraps both `<span className="setting-label">{label}</span>` and `<span className="number-unit">{unit}</span>`. In the DOM/accessibility tree (`jsdom` 27 + browsers), the input's accessible name resolves to `"Minutesmin"`, `"Secondssec"`, `"Focus rounds×"`, and `"Preparesec"`.
- **Impact:** Two of three tests in `app.test.tsx` fail out of the box, and screen-reader users hear concatenated words without spaces.
- **Fix:** Pair IDs with `useId()` (`aria-labelledby={labelId}` and `aria-describedby={unitId}` on `<input>`). This preserves full-field click-to-focus on `<label>`, makes the accessible name exact (`"Minutes"`), exposes `"min"` as description, and turns `npm test` 14/14 green.

---

### P1 — Functional, State & UX Bugs

#### F-02: Controlled `NumberSetting` traps users from clearing digits while typing
- **Where:** [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L130-L135)
- **Mechanism:** `if (e.target.value === "") return;` aborts `onChange` when backspacing the final digit of a controlled `<input value={value}>`, causing React to immediately snap the old digit back. Trying to change `25` to `45` via `Backspace × 2` leaves `"2"` in the box and turns typing `"45"` into `"245"` -> clamped to `120`.
- **Fix:** Hold transient string draft state inside `NumberSetting` while focused; commit valid in-range integers immediately, permit `""` during editing, and clamp/restore `min..max` on `blur`.

#### F-03: Presets & mode buttons bypass `locked` (`RESET TO EDIT`) and clobber unrelated modes
- **Where:** [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L245-L260), [storage.ts](file:///home/tatu/Code/AI/Timer/timer/src/domain/storage.ts#L163-L186)
- **Mechanism (Part A — Lock bypass):** `updateSettings` guards `if (locked) return;`, enforcing `RESET TO EDIT` when `running` or `paused`. However, `choosePreset()` and sidebar mode buttons ignore `locked`—a stray click on any preset or mode instantly destroys a running 40-minute Pomodoro or a Stopwatch with 30 unexported laps.
- **Mechanism (Part B — Cross-mode overwrite):** Every `Preset` stores the entire `TimerSettings` tree for **all** modes (`BUILT_IN_PRESETS` clone `DEFAULT_SETTINGS`). If a user configures Pomodoro to `50/10` and later clicks `"Quick 5m"` (a Countdown preset) or `"My stopwatch"` (which has no settings at all!), `choosePreset` silently overwrites their Pomodoro and Intervals configurations back to defaults/old snapshots.
- **Fix:** Disable preset selection (or prompt confirmation) while `locked`; when applying a preset of mode `M`, merge only `settings[M]` (leaving other modes' custom settings intact) while preserving backward-compatible `timer-lab:v1` storage shape.

#### F-04: Post-render reset in `useTimer` causes 1-frame stale-session tearing & phantom completion beep
- **Where:** [useTimer.ts](file:///home/tatu/Code/AI/Timer/timer/src/hooks/useTimer.ts#L21-L24), [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L204-L222)
- **Mechanism:** When `mode` or `phases` changes, `phases` updates synchronously during render (`useMemo`), whereas `setSession(newSession())` runs **after** render inside `useEffect([mode, phases])`. On that intermediate render pass, `viewTimer(session, now, phases)` evaluates the *old* running/paused `session` against the *new* `phases`. If the user was paused at `06:00` in a `10:00` Countdown and clicks the `"Quick 5m"` preset (still `"countdown"` mode, `totalMs = 5m`), the intermediate render computes `view.status === "completed"` with `last.mode === mode`, firing `signal(true)` (a phantom completion chime) right before `useEffect` resets to `idle`.
- **Fix:** Track the previous `[mode, phases]` tuple in state/ref and reset `session` synchronously during render (React's standard derived-reset pattern) rather than in `useEffect`.

#### F-05: Keyboard shortcuts `R` and `L` fail right after clicking Start, Pause, or Lap
- **Where:** [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L224-L243)
- **Mechanism:** `target.closest('input, textarea, select, button, [contenteditable="true"]')` blocks **all** shortcuts whenever any `<button>` has focus. After clicking **Start timer** with a mouse/trackpad, focus stays on that `<button>`—so pressing `L` to capture a lap or `R` to reset silently does nothing.
- **Fix:** Only guard `input, textarea, select, [contenteditable="true"]` for `R` and `L`. Keep `<button>` excluded only for `Space` (since browsers natively activate the focused button on `Space`, preventing a double toggle on Start/Pause and allowing `Space` to activate other focused buttons normally).

#### F-06: Mobile & Safari Web Audio silence due to non-gesture `AudioContext` creation
- **Where:** [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L74-L99)
- **Mechanism:** `signal()` instantiates `new window.AudioContext()` inside a `useEffect` triggered minutes later by `setInterval`. iOS Safari and strict mobile autoplay policies start `AudioContext` in `"suspended"` state when created outside a direct user gesture (`click`/`keydown`), silently dropping phase/completion alerts.
- **Fix:** Lazily create and `resume()` a shared `AudioContext` singleton inside the user's `startPause` gesture handler, then schedule oscillator nodes on that unlocked context when phases transition.

---

### P2 — Performance, Accessibility, Infrastructure & Security Hardening

#### F-07: Always-on 25 Hz (`40 ms`) full-tree React re-render while idle, paused, or completed
- **Where:** [useTimer.ts](file:///home/tatu/Code/AI/Timer/timer/src/hooks/useTimer.ts#L26-L33)
- **Mechanism:** `window.setInterval(..., 40)` runs unconditionally from mount to unmount, calling `setNow(performance.now())` 25 times/sec even when `session.status` is `"idle"`, `"paused"`, or `"completed"` (where `rawElapsed` ignores `nowMs`). This forces `<App />` to re-render 1,500 times per minute at rest.
- **Fix:** Run the 40 ms interval **only** while `session.status === "running"`, and attach a `document.addEventListener("visibilitychange", ...)` wakeup handler when running so foregrounding a hidden tab settles at the exact instant of visibility.

#### F-08: UI Accessibility & Copy Polish Gaps
- **Misleading Stopwatch caption:** [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L537) displays `"HOURS · MINUTES · SECONDS"` beneath `"00:00.00"` (which is actually `MINUTES · SECONDS · CENTISECONDS` until 60 minutes elapse).
- **Mobile navigation drawer:** Hamburger button ([App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L419-L425)) lacks `type="button"` and `aria-expanded={mobileNav}`; `Escape` does not dismiss `mobileNav` or `showPresetForm`; off-canvas `.sidebar` at `<=850px` ([app.css](file:///home/tatu/Code/AI/Timer/timer/src/styles/app.css#L984-L993)) remains in the keyboard `Tab` order without `inert` or `visibility: hidden`.
- **Dead metadata:** `MODES[mode].description` ([App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L42-L72)) is defined for all 4 modes and never rendered.

#### F-09: Production Web & AWS CDK Infrastructure Hardening Gaps
- **Missing Favicon & PWA Offline Capability:** `https://aika.viest.in/favicon.ico` returns S3 `403`, leaving a blank tab icon. Despite the *"LOCAL-FIRST"* badge, reloading while offline fails because there is no Web App Manifest or Service Worker asset cache.
- **S3/CloudFront `Cache-Control` & Error Responses:** [aika-stack.ts](file:///home/tatu/Code/AI/Timer/timer/cdk/lib/aika-stack.ts#L66-L71) uploads `dist/` in a single `BucketDeployment` without `Cache-Control` headers (`index.html` can be heuristically cached by browsers while `prune: true` deletes previous hashed JS/CSS chunks) and exposes raw S3 XML `403 AccessDenied` on non-root URLs.
- **No Content-Security-Policy (CSP):** `ResponseHeadersPolicy.SECURITY_HEADERS` omits `Content-Security-Policy`. Because Aika Viestin uses zero third-party origins, a strict self-only CSP is trivial to enforce.
- **Stale/Missing `dist/` Deploy Risk:** [aika.ts](file:///home/tatu/Code/AI/Timer/timer/cdk/bin/aika.ts#L28) points at `../../dist` without verifying that `dist/index.html` exists or was freshly built, allowing `cd cdk && cdk deploy` to silently ship a stale local build.
- **Public AWS Identifiers Note:** Account ID `234423661142`, zone ID, bucket name, and CloudFront distribution ID are committed in [cdk.json](file:///home/tatu/Code/AI/Timer/timer/cdk/cdk.json), [cdk.context.json](file:///home/tatu/Code/AI/Timer/timer/cdk/cdk.context.json), and [cdk/README.md](file:///home/tatu/Code/AI/Timer/timer/cdk/README.md). Not a secret leak, but ensure AWS Billing Budgets / CloudFront rate guardrails and least-privilege deploy IAM roles are active.

---

### P3 — Documentation Drift & Maintainability Debt

#### F-10: Context Calibration Drift Across Docs, Manifests & Styles
- **[AGENTS.md](file:///home/tatu/Code/AI/Timer/timer/AGENTS.md) omits `cdk/` completely:** Written prior to the CDK stack commit (`1294765`), it neither maps `cdk/` nor specifies that `GO!` authorizes `git push` **only** (and must not implicitly trigger live `cdk deploy` / `cdk destroy`).
- **[README.md](file:///home/tatu/Code/AI/Timer/timer/README.md#L7-L50) carries obsolete benchmark warnings:** Still states *"Do not provide this reference code to a benchmark agent. Distribute only `timer-lab-challenge.zip`"* and claims full React production builds could not be verified offline—confusing context for autonomous maintenance agents.
- **Version & Naming Split:** Root [package.json](file:///home/tatu/Code/AI/Timer/timer/package.json#L2-L4) is `"timer-lab"` `@ 0.1.0`, sidebar footer hardcodes `v0.1` ([App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L412)), git tag is `v1.0.0`, and `cdk/package.json` is `"aika-infra"` `@ 1.0.0`.
- **146 Hardcoded Hex Colors in [app.css](file:///home/tatu/Code/AI/Timer/timer/src/styles/app.css):** There are `0` CSS custom properties (`--*`) and 146 distinct hex literals (including ~16 near-identical lime greens). Adding new UI elements consistently is error-prone without design tokens.
- **Unpinned Prettier & Unused ESLint Directive:** `prettier` is invoked via floating `npx --yes prettier` (fails offline, currently flags 2 files), and [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx#L221) has an `eslint-disable-next-line` comment without ESLint installed.

---

## 4. How to Make Aika Viestin Better for Humans

> [!TIP]
> Every recommendation below preserves Aika Viestin's core product identity: **100% browser-local, zero accounts, zero tracking, zero backend.**

1. **Dynamic Browser Tab Title (`document.title`)**
   - Show live countdown/phase status in background tabs (e.g., `14:32 · Deep focus — Aika Viestin` or `✓ Complete — Aika Viestin`, reverting when idle). High utility for Pomodoro/Countdown users working in another tab.
2. **Screen Wake Lock API During Active Sessions**
   - Guard `navigator.wakeLock?.request("screen")` while `view.status === "running"` (and re-acquire on `visibilitychange`) so phones/tablets don't dim and sleep mid-HIIT workout or kitchen countdown.
3. **True Offline-First Installable PWA + Custom SVG Favicon**
   - Add a `<1 KB` SVG favicon matching the brand mark, `manifest.webmanifest`, and a tiny cache-first Service Worker (`vite-plugin-pwa` or 30-line vanilla SW) so `https://aika.viest.in` works on airplanes, basements, and home screens without network connectivity.
4. **Richer Audio Vocabulary & Optional System Notifications**
   - Differentiate sound cues cleanly (e.g., upbeat double-chime for Focus/Work, softer descending tone for Break/Rest, 3-2-1 subtle pips at end of Intervals, celebratory triad on Session Complete) plus an opt-in browser `Notification` toggle for backgrounded tabs.
5. **Shareable Stateless Timer Links (URL Hash / Query Params)**
   - Encode/decode optional deep links like `https://aika.viest.in/#intervals?prep=10&work=45&rest=15&rounds=10` or a "Copy link to preset" action—enabling coaches, teachers, and teammates to share exact workouts or Pomodoros with zero server storage.
6. **Quality-of-Life Session Controls**
   - **Preset summaries:** Show human-readable details under each preset name (e.g., `"Pomodoro · 25/5/15m × 4"` instead of just `"Pomodoro"`).
   - **Stopwatch fastest/slowest split badges:** Highlight best (`green`) and slowest (`amber`) laps in the lap table when `laps.length >= 3`.
   - **Phase skip / `+1 min` nudge (optional):** Allow skipping a break early in Pomodoro or adding `+1m` to an active Countdown via explicit domain transitions (`skipPhase`, `extendPhase`).

---

## 5. How to Make Aika Viestin Better for AI Agent Operators

> [!IMPORTANT]
> AI maintenance agents succeed or fail based on **signal purity**, **fast deterministic feedback loops**, and **blast-radius isolation**. Updating the repository ergonomics below turns Aika Viestin into an ideal agent-operated codebase.

### 5.1 Eliminate Context Pollution & Codify Operational Boundaries
- **Update [AGENTS.md](file:///home/tatu/Code/AI/Timer/timer/AGENTS.md):**
  - Add `cdk/` (`bin/aika.ts`, `lib/aika-stack.ts`, `cdk.json`) to **Architecture and file map**.
  - Explicitly separate **Git authorization (`GO!`)** from **AWS Production Deployment**: state clearly that `GO!` permits `git commit` + `git push origin main` only, and agents must **never** run `cdk deploy` or `cdk destroy` unless explicitly instructed to deploy to AWS.
  - Document the canonical verification command (`npm run verify`).
- **Clean [README.md](file:///home/tatu/Code/AI/Timer/timer/README.md) & Sync Versions:**
  - Remove the obsolete `"Benchmark fairness"` (`timer-lab-challenge.zip`) and `"Offline verification note"` sections so agents don't misclassify the live production repo as an unbuildable benchmark fixture.
  - Align `package.json` (`"name": "aika-viestin"`, `"version": "1.0.0"`) and inject `package.json` version into the sidebar badge via Vite `define` instead of hardcoding `v0.1`.

### 5.2 Establish a Single Deterministic Gate (`npm run verify` + CI)
- **Pin `prettier` in root `devDependencies`** + add `.prettierignore` (`dist`, `node_modules`, `cdk/cdk.out`, `*.tsbuildinfo`) so formatting works identically in offline/sandboxed agent workspaces without `npx --yes` network fetches.
- **Add root convenience scripts in [package.json](file:///home/tatu/Code/AI/Timer/timer/package.json):**
  - `"format": "prettier --write ."`
  - `"format:check": "prettier --check ."`
  - `"check:cdk": "npm --prefix cdk run typecheck"`
  - `"verify": "npm run format:check && npm run check && npm run check:cdk && npm test && npm run build"`
- **Add `.github/workflows/ci.yml`:** Run `npm ci`, `(cd cdk && npm ci)`, and `npm run verify` on every push and PR so broken tests like F-01 can never silently land on `main`.

### 5.3 Modularize `App.tsx` & Tokenize `app.css` for Parallel Agent Edits
Right now, `domain/` and `hooks/` are cleanly separated, while [App.tsx](file:///home/tatu/Code/AI/Timer/timer/src/App.tsx) (972 LOC) and [app.css](file:///home/tatu/Code/AI/Timer/timer/src/styles/app.css) (1,107 LOC) concentrate all UI and browser APIs into two large files.
- **Extract thin browser adapters (`src/adapters/`):**
  - `src/adapters/audio.ts` (gesture-unlocked `AudioContext` synthesizer)
  - `src/adapters/csv.ts` (pure CSV string builder—unit-testable without DOM!—plus Blob download helper)
- **Split UI panels (`src/components/`):**
  - `NumberSetting.tsx`, `TimerDial.tsx`, `SettingsPanel.tsx`, `PresetsPanel.tsx`, `TimelineOrLaps.tsx`, `Sidebar.tsx`.
  - *Agent payoff:* Each file drops to ~80–180 LOC; agents spend 75% fewer tokens per task and parallel subagents/swarms can work on Audio, Presets, and Timeline concurrently without merge conflicts.
- **Extract `:root` CSS Custom Properties (`src/styles/tokens.css` or top of `app.css`):**
  - Consolidate the 146 raw hex values into ~16 semantic tokens (`--bg-canvas`, `--bg-card`, `--bg-elevated`, `--border-subtle`, `--accent-primary`, `--accent-amber`, `--accent-info`, `--text-primary`, `--text-secondary`, `--text-muted`). Agents implementing new features will automatically match the visual language.

### 5.4 Close Test Suite Blind Spots
- **[storage.test.ts](file:///home/tatu/Code/AI/Timer/timer/tests/storage.test.ts):** Add tests for `loadPreferences` / `savePreferences` covering corrupt JSON, `localStorage` `SecurityError` exceptions, 30-preset cap, 40-character name cap, and forcing `builtIn: false`.
- **`tests/useTimer.test.ts` (new):** Test hook-level start/pause/reset, running-only interval behavior, and synchronous reset on mode/preset switches without intermediate `"completed"` flashes.
- **[app.test.tsx](file:///home/tatu/Code/AI/Timer/timer/tests/app.test.tsx):** Fix F-01 and add tests for `Space`/`R`/`L` keyboard shortcuts (including while a button is focused!), `RESET TO EDIT` lock enforcement across inputs & presets, and CSV export generation.
- **`cdk/test/aika-stack.test.ts` (new):** Use `aws-cdk-lib/assertions` to lock down `BlockPublicAccess.BLOCK_ALL`, `RemovalPolicy.RETAIN`, OAC binding, HTTPS redirect, and security headers.

---

## 6. Suggested Execution Roadmap

| Phase | Scope | Effort | Outcome |
| :--- | :--- | :---: | :--- |
| **Phase 1: Baseline Repair & Calibration** | Fix F-01 (`NumberSetting` labels + 14/14 green `npm test`), F-02 (input clear/blur UX), F-03 (preset lock & mode-scoped apply), F-04 (`useTimer` sync reset), F-05 (`R`/`L` shortcut focus bug), F-06 (gesture-unlocked Web Audio), F-07 (idle 25 Hz loop); calibrate `AGENTS.md` & `README.md`; pin Prettier & fix formatting. | Small | Bug-free runtime, 100% green deterministic checks, accurate agent docs. |
| **Phase 2: Agent & CI Architecture** | Add `npm run verify`, `.github/workflows/ci.yml`, CSS design tokens, `src/adapters/*` + `src/components/*` split, expanded `storage` / `useTimer` / `app` / `cdk` tests, and pre-deploy `dist/` guard in `cdk/bin/aika.ts`. | Medium | Frictionless multi-agent maintainability and regression-proof CI/CD. |
| **Phase 3: Human UX & Infra Polish** | Live `document.title`, Screen Wake Lock, SVG favicon + offline PWA manifest/SW, split S3 `Cache-Control` + CloudFront CSP header, stopwatch best/worst lap badges, and shareable `#mode?...` preset URLs. | Medium | Best-in-class local-first timer UX online and offline. |

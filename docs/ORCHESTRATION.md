# Aika Viestin — Distributed Parallel Worktree Orchestration

This guide defines how multiple AI agents (and human maintainers) collaborate safely in parallel `git worktree`s on Aika Viestin using the **Coordinator-Integrated Local Worktree Model**.

## 1. Core topology and authority boundaries

Parallel collaboration separates **integration authority** from **feature execution**:

| Role                         | Workspace & Branch               | Permitted Actions                                                                                                                                                                                                                               | Forbidden Actions                                                                                                                                                                                    |
| :--------------------------- | :------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Coordinator / Integrator** | Primary repo root (`main`)       | Decompose tasks into disjoint scopes, create/bootstrap worktrees, run `wt audit` & `wt integrate`, batch updates to shared docs/wiring, push to `origin main` **only on explicit `GO!`**, run AWS/CDK ops **only on explicit deploy approval**. | Skipping `wt audit` or `npm run verify` before integrating a branch.                                                                                                                                 |
| **Worktree Worker**          | `worktrees/<slug>` (`wt/<slug>`) | Read any file for context; edit **only** files inside its leased `--scope`; run `npm run verify` in its worktree; commit cleanly to `wt/<slug>`; return a structured handoff report.                                                            | Editing files outside `--scope`, editing shared docs/manifests, merging into `main`, running `git push` (even if `GO!` appears in context), creating tags/releases, or running any AWS/CDK mutation. |

> **Why this matters:** `GO!` in `AGENTS.md` authorizes staging, committing, and pushing from `main` to `origin main`. Workers on `wt/*` branches must never interpret `GO!` as permission to push a worker branch or merge directly into `main`.

## 2. File ownership & contention map

To prevent merge conflicts across parallel worktrees, every file falls into one of two ownership classes:

### A. Parallel-leasable modules (exclusive lease per active worktree)

| Slice / Concern                          | Typical Exclusive Lease (`--scope`)                                          |
| :--------------------------------------- | :--------------------------------------------------------------------------- |
| Timer pure domain                        | `src/domain/timer.ts,tests/timer.test.ts`                                    |
| Storage & presets model                  | `src/domain/storage.ts,tests/storage.test.ts`                                |
| Timer React hook                         | `src/hooks/useTimer.ts,tests/useTimer.test.ts`                               |
| Audio cues adapter                       | `src/adapters/audio.ts,tests/audio.test.ts`                                  |
| CSV export adapter                       | `src/adapters/csv.ts,tests/csv.test.ts`                                      |
| Fullscreen / Wake Lock / browser adapter | `src/adapters/fullscreen.ts` (or new `src/adapters/<name>.ts`)               |
| Numeric inputs                           | `src/components/NumberSetting.tsx,tests/number-setting.test.tsx`             |
| Dial & transport controls                | `src/components/TimerDial.tsx,src/styles/timer.css`                          |
| Settings panel                           | `src/components/SettingsPanel.tsx,src/styles/panels.css`                     |
| Presets panel                            | `src/components/PresetsPanel.tsx`                                            |
| Timeline & lap history                   | `src/components/SessionTimeline.tsx`                                         |
| Sidebar & topbar navigation              | `src/components/Sidebar.tsx,src/components/Topbar.tsx,src/styles/layout.css` |
| Responsive / breakpoint rules            | `src/styles/responsive.css`                                                  |
| CDK stack & infra tests                  | `cdk/bin/aika.ts,cdk/lib/aika-stack.ts,cdk/test/`                            |

**Rule of thumb:** Add new feature tests in a dedicated file (`tests/<feature>.test.ts(x)`) rather than appending every parallel worker's tests into `tests/app.test.tsx`.

### B. Coordinator-only shared files (never leased to parallel workers by default)

`scripts/worktree.mjs` automatically blocks workers from touching these unless `--allow-shared` is explicitly granted for a serialized task:

- `AGENTS.md`, `README.md`
- `docs/KNOWLEDGE_BANK.md`, `docs/DEVELOPMENT.md`, `docs/ORCHESTRATION.md`, `docs/carbon_mental_map.md`
- `package.json`, `package-lock.json`, `cdk/package.json`, `cdk/package-lock.json`, `cdk/cdk.context.json`

Also serialize changes to thin wiring files (`src/App.tsx`, `src/modes.ts`, `src/styles/tokens.css`, `src/styles/app.css`, `index.html`)—at most one active worktree may lease any of these at a time.

## 3. Worktree lifecycle CLI (`npm run wt`)

All local worktrees live under `worktrees/<slug>` (gitignored, non-dot so headless agents can write inside leased files without dot-directory prompts) and track exclusive write-scope leases inside `<git-common-dir>/wt-leases/<slug>.json`, keeping every worktree's `git status` clean.

```bash
# 1. Create a leased worktree and install isolated root + CDK dependencies
npm run wt -- create f02-number-input \
  --scope "src/components/NumberSetting.tsx,tests/number-setting.test.tsx" \
  --title "Fix controlled number input clearing (F-02)" \
  --bootstrap

# 2. Inspect all active worktrees, branches, dirty counts, and leases
npm run wt -- list

# 3. Audit one or all worktrees for write-scope compliance
npm run wt -- audit
npm run wt -- audit f02-number-input

# 4. Run scope audit + full verification (format, tsc, cdk tsc, vitest, vite build)
npm run wt -- verify f02-number-input

# 5. Coordinator serial integration: audit -> rebase on main -> verify -> merge -> clean
npm run wt -- integrate f02-number-input

# 6. Manual cleanup or pruning orphaned lease records
npm run wt -- clean f02-number-input
npm run wt -- clean --prune
```

### Environment isolation rules

- **Dependencies:** Fresh worktrees do not share gitignored `node_modules/`. Always run `--bootstrap` (or `npm run wt -- bootstrap <slug>`), which runs deterministic `npm ci` in both the worktree root and `cdk/`.
- **Headless workflow permissions:** Background `run_workflow` workers cannot answer interactive file-write permission prompts. If your CLI policy prompts on writes inside gitignored `worktrees/<slug>`, either allow writes under `worktrees/` in your CLI rules or run workers interactively inside each worktree directory.
- **Dev/preview servers:** Never bind parallel Vite servers to the default port `5173`/`4173`. Pass `--port 0` (e.g., `npx vite --port 0`) if an agent needs a local preview server.
- **Formatting:** Prettier is pinned in `devDependencies`. Run `npm run format` / `npm run format:check` inside the worktree; never use floating `npx --yes prettier`.

## 4. Integration queue protocol

When fanning out a batch of parallel worktree tasks:

1. **Pre-flight on `main`:** Confirm `main` is clean and passes `npm run verify`. Never fan out from a red baseline.
2. **Partition scopes:** Assign each worker a unique `<slug>` and disjoint `--scope`. `wt create` rejects overlapping leases before any worker starts.
3. **Dispatch workers:** Give each worker a brief based on [docs/templates/worker-brief.md](templates/worker-brief.md) (or run [workflows/parallel_worktrees.py](../workflows/parallel_worktrees.py)).
4. **Collect handoffs:** Each worker commits its work on `wt/<slug>`, passes `npm run verify` inside `worktrees/<slug>`, and reports any documentation or shared-wiring notes in `doc_notes` instead of editing shared docs directly.
5. **Integrate serially:** On `main`, run `npm run wt -- integrate <slug>` one branch at a time (foundational slices first). Each integration automatically audits scope, rebases onto the latest `main`, re-runs full `npm run verify`, merges into local `main`, and removes the worktree.
6. **Batch shared updates:** After the wave is integrated, the Coordinator applies any accumulated `doc_notes` (updating `docs/KNOWLEDGE_BANK.md`, `AGENTS.md`, or `src/App.tsx` wiring) in one clean commit, runs `npm run verify`, and waits for explicit `GO!` before pushing to `origin main`.

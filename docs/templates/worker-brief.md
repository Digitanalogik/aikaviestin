# Worktree Worker Brief Template

Use this template when delegating an isolated task to a parallel AI agent operating inside `.worktrees/<slug>`.

---

## Assignment

- **Task slug:** `<slug>` (e.g. `f02-number-input`)
- **Worktree directory:** `<repo-root>/.worktrees/<slug>`
- **Assigned branch:** `wt/<slug>`
- **Goal:** <1–3 sentences describing the exact behavior change and acceptance criteria>

## Strict Write-Scope Lease

- **Allowed write paths (exclusive lease):** `<comma-separated paths/globs matching wt create --scope>`
- **Read-only context:** You may read any file in `<repo-root>/.worktrees/<slug>` (`AGENTS.md`, `docs/KNOWLEDGE_BANK.md`, `src/domain/timer.ts`, etc.).
- **Forbidden writes:** Do **not** modify files outside your leased paths. Do **not** edit `AGENTS.md`, `README.md`, `docs/*`, `package.json`, `package-lock.json`, or `cdk/cdk.context.json` unless explicitly listed in your lease above. If documentation updates are needed, report them in `doc_notes` in your handoff.

## Operational Rules

1. Execute all file edits and shell commands inside `<repo-root>/.worktrees/<slug>`.
2. Preserve all invariants in `AGENTS.md` (pure `src/domain/timer.ts`, `performance.now()` monotonic timing, `timer-lab:v1` compatibility, accessibility, reduced motion).
3. Add or update deterministic Vitest / Testing Library regression tests inside your leased test file(s).
4. Run `npm run format` and `npm run verify` inside `<repo-root>/.worktrees/<slug>` before committing.
5. Commit your changes cleanly to `wt/<slug>` with a concise, informative commit message.
6. **NEVER** run `git push`, `git merge main`, `git tag`, `cdk deploy`, or `cdk destroy`. Integration into `main` and remote pushes belong exclusively to the Coordinator.

## Required Handoff Output

Return a concise summary containing:

- `slug`: `<slug>`
- `branch`: `wt/<slug>`
- `commit_sha`: `<full or short commit SHA on wt/<slug>>`
- `files_changed`: `[<repo-relative paths modified or added>]`
- `verify_passed`: `true | false` (with exact command results)
- `summary`: `<what changed and how it was verified>`
- `doc_notes`: `[<any updates the Coordinator should make to docs or shared wiring>]`
- `blocked`: `<null or blocker description if unable to complete within lease>`

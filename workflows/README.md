# Antigravity Workflows

Reusable `run_workflow` scripts for coordinating distributed parallel AI agents on Aika Viestin.

## `parallel_worktrees.py`

Orchestrates a wave of parallel agents working in isolated `worktrees/<slug>` directories under the Coordinator-Integrated Local Worktree model documented in [docs/ORCHESTRATION.md](../docs/ORCHESTRATION.md).

> **Permission prerequisite:** Background `run_workflow` agents cannot respond to interactive write-approval prompts. Ensure your CLI permission settings allow file edits inside `worktrees/` before dispatching unattended parallel waves.

### Phases

1. **Prepare:** Runs `scripts/worktree.mjs create` (with `--bootstrap`) for every task. Fails fast before spawning any agents if two tasks declare overlapping write scopes or touch Coordinator-only shared files.
2. **Fan out:** Launches one bounded worker agent per worktree concurrently using `with_budget` + `parallel`, requiring a strict JSON handoff (`commit_sha`, `files_changed`, `verify_passed`, `summary`, `doc_notes`, `blocked`).
3. **Audit & coordinate:** Runs `scripts/worktree.mjs audit <slug>` serially on each completed worktree. Only runs `scripts/worktree.mjs integrate <slug>` when `auto_integrate: true` is explicitly passed. Never pushes to `origin` or runs AWS/CDK commands.

### Example `Args` payload

```json
{
  "base_ref": "HEAD",
  "bootstrap": true,
  "auto_integrate": false,
  "model": "inherit",
  "max_tokens": 800000,
  "max_seconds": 1800,
  "tasks": [
    {
      "slug": "f02-number-input",
      "title": "Allow clearing controlled number inputs (F-02)",
      "allowed_paths": [
        "src/components/NumberSetting.tsx",
        "tests/number-setting.test.tsx"
      ],
      "prompt": "Fix F-02 in NumberSetting so users can clear digits while typing and clamp/restore on blur. Add deterministic interaction tests."
    },
    {
      "slug": "f06-audio-unlock",
      "title": "Unlock shared AudioContext on user gesture (F-06)",
      "allowed_paths": ["src/adapters/audio.ts", "tests/audio.test.ts"],
      "prompt": "Refactor src/adapters/audio.ts to reuse a lazily unlocked AudioContext safely across browsers and add unit tests with a mocked AudioContext."
    }
  ]
}
```

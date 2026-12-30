"""Reusable Antigravity `run_workflow` script for parallel worktree orchestration.

Run via the `run_workflow` tool with `ScriptPath` pointing to this file and
`Args` matching the schema documented in `workflows/README.md`.

Safety boundaries:
- Fails fast in Phase 1 if any two tasks have overlapping write scopes.
- Workers edit strictly inside `.worktrees/<slug>` on `wt/<slug>` branches.
- Never runs `git push`, `git tag`, or any AWS/CDK mutation.
"""

import json
import os
import subprocess

HANDOFF_SCHEMA = {
    "type": "object",
    "properties": {
        "slug": {"type": "string"},
        "branch": {"type": "string"},
        "commit_sha": {"type": "string"},
        "files_changed": {"type": "array", "items": {"type": "string"}},
        "verify_passed": {"type": "boolean"},
        "summary": {"type": "string"},
        "doc_notes": {"type": "array", "items": {"type": "string"}},
        "blocked": {"type": ["string", "null"]},
    },
    "required": [
        "slug",
        "branch",
        "commit_sha",
        "files_changed",
        "verify_passed",
        "summary",
        "doc_notes",
        "blocked",
    ],
}


def run_wt(repo_root: str, wt_args: list[str]) -> str:
    proc = subprocess.run(
        ["node", os.path.join(repo_root, "scripts", "worktree.mjs"), *wt_args],
        cwd=repo_root,
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        raise RuntimeError(
            f"wt {' '.join(wt_args)} failed (exit {proc.returncode}):\n"
            f"{proc.stdout}\n{proc.stderr}".strip()
        )
    return proc.stdout.strip()


def build_worker_prompt(repo_root: str, task: dict) -> str:
    slug = task["slug"]
    wt_dir = os.path.join(repo_root, ".worktrees", slug)
    scope = ", ".join(task["allowed_paths"])
    extra_verify = task.get("verify_cmd", "npm run verify")
    return f"""Worktree task: {task.get("title", slug)}

You are a Worktree Worker operating strictly inside:
  Worktree directory: {wt_dir}
  Branch: wt/{slug}
  Exclusive write-scope lease: {scope}

Task instructions:
{task["prompt"]}

Mandatory rules:
1. Read AGENTS.md and docs/KNOWLEDGE_BANK.md inside {wt_dir} before editing.
2. Edit ONLY files inside {wt_dir} that match your exclusive lease: {scope}.
   Do NOT touch shared files (AGENTS.md, README.md, docs/*, package.json, package-lock.json) unless explicitly listed in your lease.
   Record any needed doc or wiring follow-ups in `doc_notes`.
3. Add or update deterministic tests covering your change.
4. From {wt_dir}, run `npm run format` and `{extra_verify}` and confirm every check passes.
5. Commit your changes cleanly on branch `wt/{slug}` (working tree must be clean at handoff).
6. NEVER run `git push`, `git merge`, `git tag`, `cdk deploy`, or `cdk destroy`.
7. Finish by returning the required JSON handoff object with your real commit SHA and changed files.
"""


async def main():
    repo_root = WORKSPACES[0] if WORKSPACES else os.getcwd()
    tasks = args.get("tasks") or []
    if not isinstance(tasks, list) or len(tasks) == 0:
        raise ValueError("Args must provide a non-empty `tasks` list.")

    base_ref = args.get("base_ref", "HEAD")
    bootstrap = bool(args.get("bootstrap", True))
    auto_integrate = bool(args.get("auto_integrate", False))
    model = args.get("model", "inherit")
    max_tokens = args.get("max_tokens", 800_000)
    max_seconds = args.get("max_seconds", 1800)

    phase("Prepare worktrees and validate exclusive leases")
    created_slugs = []
    for task in tasks:
        slug = task["slug"]
        allowed_paths = task.get("allowed_paths") or []
        if not allowed_paths:
            raise ValueError(f"Task '{slug}' must declare non-empty allowed_paths.")
        cmd = [
            "create",
            slug,
            "--base",
            base_ref,
            "--scope",
            ",".join(allowed_paths),
            "--title",
            task.get("title", slug),
        ]
        if bootstrap:
            cmd.append("--bootstrap")
        if task.get("allow_shared"):
            cmd.append("--allow-shared")
        out = run_wt(repo_root, cmd)
        created_slugs.append(slug)
        log(out)

    phase("Fan out parallel worktree workers")

    async def dispatch_workers(scope):
        results = await parallel(
            tasks,
            lambda t: agent(
                build_worker_prompt(repo_root, t),
                schema=HANDOFF_SCHEMA,
                role=f"Worker {t['slug']}",
                workspace="inherit",
                model=t.get("model", model),
            ),
        )
        usage = tokens_used(scope)
        log(f"Worker wave tokens used: {usage['total_tokens']}")
        return results

    try:
        handoffs = await with_budget(
            dispatch_workers,
            max_tokens=max_tokens,
            max_agents=len(tasks),
            max_seconds=max_seconds,
        )
    except BudgetExceeded as err:
        log(f"Workflow stopped by budget: {err}")
        raise

    phase("Audit leases and coordinate integration")
    report = []
    for handoff in handoffs:
        slug = handoff["slug"]
        entry = {"handoff": handoff, "audit": None, "integrated": False}
        if handoff.get("blocked"):
            log(f"BLOCKED {slug}: {handoff['blocked']}")
            report.append(entry)
            continue
        try:
            audit_out = run_wt(repo_root, ["audit", slug])
            entry["audit"] = audit_out
            log(audit_out)
            if auto_integrate and handoff.get("verify_passed"):
                int_out = run_wt(repo_root, ["integrate", slug])
                entry["integrated"] = True
                log(int_out)
        except Exception as exc:
            entry["audit"] = f"FAILED: {exc}"
            log(f"AUDIT/INTEGRATION FAILED for {slug}: {exc}")
        report.append(entry)

    print(json.dumps(report, indent=2))


await main()

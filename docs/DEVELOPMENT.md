# Aika Viestin — Development, Backlog & Delivery Principles

> Synthesized from `docs/carbon_mental_map.md` and the current repository conventions. The mental map is an audit snapshot, not a live status report: it records `v1.0.0` at `9a5c9ff`, two failing UI tests, and other findings that must be revalidated before work. This document proposes operating policy; it does not authorize a commit, push, release, or AWS change.

## 1. Engineering principles

1. **Protect the product contract.** Aika Viestin remains local-first, with no backend, accounts, tracking, or remote timer data. Preserve monotonic `performance.now()` timing, pure domain calculations, phase ordering, formatting, the `timer-lab:v1` storage key, and ephemeral active sessions/laps unless a migration is explicitly requested.
2. **Make a green baseline a release gate.** Fix F-01 before adding automation that could deploy a known-broken tree. Every release candidate needs passing application/CDK typechecks, tests, formatting, and a production build; report failures honestly.
3. **Keep changes small and reversible.** Prefer one coherent behavior change with focused regression tests over broad rewrites. A refactor must not silently change timer, storage, accessibility, or deployment behavior.
4. **Respect boundaries.** Keep React/DOM and browser side effects out of `src/domain/`; keep UI-side timekeeping out of the domain; keep AWS mutations out of ordinary application changes and CI.
5. **Treat accessibility and keyboard behavior as behavior.** Preserve exact accessible names, focus styles, native button behavior, responsive navigation, and reduced-motion support. Add interaction tests when changing controls.
6. **Use evidence, not audit labels, to close work.** Re-read the relevant code and tests, reproduce the issue, define acceptance criteria, and link the result. Audit findings are candidates for triage, not automatic instructions.
7. **Reduce blast radius.** Build once for a release, deploy only the intended SHA, use a production approval gate, prevent overlapping deployments, and define a rollback path before deploying.
8. **Keep context current.** Update the relevant docs when architecture, commands, storage, or operational policy changes. Do not rewrite the historical audit to imply that findings were fixed.

## 2. Context and source of truth

- `docs/carbon_mental_map.md`: historical mental map and full audit; useful context, but its health snapshot and line references may drift.
- `docs/KNOWLEDGE_BANK.md`: curated architecture, invariants, and triage reference; update it when the system changes.
- `docs/DEVELOPMENT.md`: forward-looking development, backlog, and delivery policy (this document).
- `docs/ORCHESTRATION.md`: distributed parallel worktree orchestration rules, exclusive write-scope leases, and coordinator integration protocol.
- `AGENTS.md`: operational rules for agents and maintainers, including Git authorization.
- GitHub Issues and code/tests: authoritative records of current work and behavior. A finding is not complete because it appears in a document.

## 3. Roadmap with explicit exit gates

The phases are a sequence of evidence-based milestones, not a commitment to deploy at the end of each phase. A maintainer must approve each release separately.

| Phase                                          | Scope                                                                                                                                                                                                                                                                                               | Exit gate                                                                                                                            |
| :--------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| **0 — Stabilize the baseline**                 | Resolve F-01, restore green tests, fix formatting, pin Prettier, add `npm run verify`, and add pull-request/push CI (`.github/workflows/ci.yml`, no AWS deployment job) — implemented locally.                                                                                                      | Application and CDK typechecks, tests, formatting, and production build all pass on the same SHA in local and CI runs.               |
| **1 — Correctness and UX**                     | F-02 through F-08 resolved locally with regression tests (editing, preset lock + mode-scoped apply, synchronous derived reset, shortcuts + zero-countdown guard, gesture-unlocked audio, running-only refresh loop, dial caption, and mobile nav A11y). A patch release requires separate approval. | No known release-blocking or data-loss regressions; interaction and boundary tests pass. A patch release requires separate approval. |
| **2 — Maintainability and platform hardening** | Modular UI/adapters, semantic design tokens, expanded storage/hook/CDK assertion tests, and `dist/index.html` pre-synth guard implemented locally. Remaining: CloudFront CSP & custom error-response hardening (F-09).                                                                              | Changes are independently testable, infrastructure diffs are understood, and no broad refactor changes timer semantics.              |
| **3 — Automated release delivery**             | Implemented `.github/workflows/release.yml` (release-only OIDC S3 + CloudFront sync with split cache headers and post-deploy smoke test) and CDK `GitHubDeployRole`. Remaining: approved `cdk deploy` to provision the role and GitHub `production` Environment setup.                              | A release rehearsal succeeds with approved credentials and a reviewed CDK plan; ordinary pushes never deploy.                        |
| **4 — Optional product capabilities**          | Consider PWA/offline support, wake lock, dynamic titles, richer notifications, shareable preset links, and lap insights only after product approval.                                                                                                                                                | Each feature has an explicit specification, accessibility/persistence decisions, tests, and rollout/rollback notes.                  |

A phase may be reordered for user impact, but F-01 should not be skipped while CI or deployment automation is being enabled.

## 4. Backlog management

### Issue policy

- Create one GitHub Issue per independently deliverable concern rather than one large “implement the audit” issue. Link the relevant F-ID from the mental map.
- Use labels such as `release-blocker`, `bug`, `accessibility`, `performance`, `infrastructure`, `deployment`, `docs`, `feature`, and `needs-verification`.
- Priority meanings: **P0/release-blocker** = failing verification or a production safety issue; **P1** = correctness, state, or potential data-loss risk; **P2** = UX, performance, and hardening; **P3** = documentation/tooling/maintenance debt.
- Every issue should record the current evidence, expected behavior, acceptance criteria, tests, rollout considerations, and rollback approach. Mark unconfirmed audit hypotheses `needs-verification` until reproduced.
- Do not close an issue solely because a recommendation was read. Close it with a linked change and passing evidence, then update the knowledge base if the system-level understanding changed.
- Keep optional feature ideas separate from repair work until a product decision is recorded. Do not silently change the package name/version or rewrite `v1.0.0` to resolve metadata drift.

### Initial triage map

| Work      | Suggested handling                                                                                                                    |
| :-------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| F-01      | P0 release blocker; fix accessible label association and make the existing UI tests green.                                            |
| F-02–F-07 | Separate P1 issues with focused regression tests; revalidate F-03/F-04 before changing preset or session semantics.                   |
| F-08      | P2 accessibility/copy issues, including mobile navigation and the Stopwatch caption.                                                  |
| F-09      | Split into cache/error-response, CSP, stale-build protection, favicon/PWA, and AWS guardrail issues; do not treat them as one change. |
| F-10      | Keep resolved documentation work distinct from remaining package-version, sidebar-version, design-token, and tooling debt.            |
| CI/CD     | Add issues for the verification gate, CI, release workflow, OIDC/IAM, production environment, cache policy, and smoke testing.        |

## 5. GitHub Actions and AWS delivery principles

### Current state and terminology

- `.github/workflows/ci.yml` (verification-only, using `actions/checkout@v7` for this SHA-256 repository) and `.github/workflows/release.yml` (release-only OIDC S3 + CloudFront sync) are active on `main`; `AikaStack` provisions `aika-viestin-github-deploy`, and the protected `production` GitHub Environment gates `v*` release deployments (see [cdk/README.md](../cdk/README.md)).
- The existing CDK `BucketDeployment` uploads `dist/` and already configures a CloudFront invalidation for `/*`. A normal `cdk deploy` should not need a second, duplicate invalidation unless a manual upload or a specific operational requirement calls for one.
- The current single-distribution S3/CloudFront setup is an **in-place content update**, not a true zero-downtime rolling deployment. If rolling/blue-green delivery is a requirement, specify a separate infrastructure design rather than claiming that a workflow alone provides it.

### Event policy

| Event                                                   | Verification CI                    | AWS production mutation                                        |
| :------------------------------------------------------ | :--------------------------------- | :------------------------------------------------------------- |
| Pull request                                            | Required                           | Never                                                          |
| Push to a feature branch or `main`                      | Required                           | Never                                                          |
| Tag creation without an approved release process        | Optional verification              | Never by default                                               |
| Approved published release / chosen release tag trigger | Required for the exact release SHA | Allowed only after the production environment approval         |
| Manual maintenance workflow                             | As required                        | Explicit maintainer action only; never part of ordinary pushes |

Choose **one** release deployment trigger—preferably an approved published GitHub release, or a tag push if the team prefers tag-driven releases. Do not enable both release and tag triggers for the same deployment, which could cause duplicate updates.

### Workflow responsibilities

1. **Verification workflow:** install root and CDK dependencies with `npm ci`; run formatting, application typechecking, tests, production build, and CDK typechecking. Once added, use one canonical `npm run verify` script; until then, run the existing scripts individually. This workflow must never call `cdk deploy`, `cdk destroy`, or a mutating AWS CLI command.
2. **Release verification:** verify that the release tag names a unique semantic version, check out that exact tag/SHA, align release metadata in an approved change, and require the green verification result for that SHA. A release event must not deploy an unrelated default-branch checkout.
3. **Production deployment job:** use a protected GitHub `production` environment with required reviewers. Use GitHub OIDC to assume a least-privilege AWS deployment role; do not store long-lived AWS access keys in the repository or workflow secrets.
4. **Plan and deploy:** build fresh `dist/`, verify that `dist/index.html` exists, synthesize and inspect the CDK plan/diff, then deploy only with the approved role and reviewed approval settings. Prevent overlapping runs with a non-canceling production concurrency group.
5. **Cache and smoke test:** let the CDK deployment perform its configured `/*` invalidation, verify the invalidation/status and CloudFront outputs, then check `https://aika.viest.in/` and its assets/title. If a manual S3 upload is ever used instead, create and verify an explicit CloudFront invalidation as a separate reviewed step.
6. **Rollback:** redeploy the previous approved release artifact or distribution configuration. Do not use `cdk destroy` as a routine rollback; the bucket has `RETAIN` semantics and destruction is a separate destructive operation.

## 6. Release checklist

Before any production release, a maintainer should be able to answer **yes** to all of these:

- [ ] The intended SHA has passing formatting, application/CDK typechecks, tests, and production build results.
- [ ] F-01 and any other release-blocking issues are closed with evidence; no known failing test is being ignored.
- [ ] Package name/version, sidebar version, Git tag, and release metadata are intentionally aligned in an approved release change.
- [ ] A unique semantic-version tag/release has been explicitly approved; `v1.0.0` has not been rewritten.
- [ ] The release workflow checks out the exact release SHA and builds fresh assets.
- [ ] The production environment approval and least-privilege OIDC role are in place.
- [ ] The CDK plan/diff has been reviewed, including any infrastructure changes.
- [ ] CloudFront invalidation and post-deploy smoke checks have a defined verification step.
- [ ] A rollback to the previous approved release is documented, and no destructive stack operation is planned.
- [ ] Backlog issues and relevant documentation are updated after the release outcome is known.

## 7. Immediate next backlog items

1. **Baseline gate:** F-01 and the canonical local/CI verification command.
2. **Correctness:** independent P1 issues for F-02 through F-07, with regression tests and explicit lock/preset/session semantics.
3. **Delivery design:** CI without AWS mutations, then a separately approved release workflow with OIDC and production environment protection.
4. **Platform hardening:** stale-build guard, cache/error-response policy, CSP, CDK assertions, and a decision on whether true rolling delivery is actually required.
5. **Product capabilities:** only after the maintainers approve scope, persistence, accessibility, and rollout behavior.

Implementing workflow files, configuring GitHub environments/OIDC, and changing AWS IAM or production resources are separate implementation tasks requiring explicit approval. They are not performed by this principles document.

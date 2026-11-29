# Workbench execution and review workflow

> **Entry:** use `prepare-new-workbench` to prepare or resume a project. Read [project priorities](PROJECT-ORDER.md). Setup and this document do not independently authorize implementation, external review exports, main merges, publishing or pushes.

## Hierarchy and branches

```text
Agent harness: authorization, priorities, at most two active projects
└── Project orchestrator: project branch, persistent state, integration
    ├── Milestone branch (from the orchestrator/project branch)
    │   ├── Short-lived task worker → focused independent change review
    │   ├── Short-lived task worker → focused independent change review
    │   └── Independent isolated milestone reviewer → accept/reject
    └── Project review + independent Codex review → reconcile
        → project critique → adversarial code review
        → final sign-off for exact commit → authorized main integration/version
```

Project branch: `codex/feature/<project>`. Milestone: `codex/milestone/<project>-<milestone>`. Task: `codex/task/<project>-<milestone>-<task>`. Milestones branch from the project; tasks branch from their milestone. Every worktree stays under the primary repository's `.worktrees/`. Existing single-milestone features may use the feature branch as milestone integration; record that explicit alias rather than inventing another branch unnecessarily.

The harness owns cross-project priority, authorization and shared-contract arbitration. One orchestrator owns each project. Up to two independent projects may run at once; X task workers is bounded by available slots, independent ready tasks and actual ownership. Separate branches alone do not establish independence. Shared schemas/registries/dependencies/saves have one owner and serialized integration.

The hierarchy is logical; runtime delegation depends on the host's actual tools, agent roles, permissions, concurrency and depth limits. Verify those during preparation. Where the orchestrator cannot spawn nested agents, it returns bounded dispatch packets and the harness launches sibling workers/reviewers on its behalf. Independence and ownership remain unchanged; never silently self-implement/self-review or raise limits/bypass permissions. Claude's orchestrator allowlist includes `Agent`, but availability still needs checking against the installed host/version ([official tool/depth documentation](https://code.claude.com/docs/en/sub-agents#restrict-which-subagents-can-be-spawned)).

## Prepare before dispatch

1. Inspect root, current branch, worktrees, staged/unstaged/untracked changes and existing workbench state. Preserve unrelated work. Reuse a compliant worktree when appropriate.
2. Identify project ID, approved spec/plan, current authorization and the first dependency-ready, player-visible slice. Planning-only means stop before product code or implementation dispatch.
3. Map milestones/tasks and consumed/produced contracts. Choose branch/worktree names, exact file ownership and shared-file leases. Initialize state before workers start.
4. Record scoped commands, baseline failures, acceptance/demo evidence and dependency/tool approvals. Missing tests or unavailable reviewers remain pending, never inferred passes.
5. Return a concrete readiness packet: state path, owner, branches/SHAs, next task, authorizations/blocks and required review gates. Do not create branches or spawn workers merely to fill empty slots.

## Short-lived task cycle

Give each worker one dedicated task: ID, spec/plan, milestone base SHA, exact owned files, contract versions, acceptance assertions, scoped checks, demo requirement and stop conditions. Tell it it is not alone and must preserve others' changes. Worker reports an exact commit, diff, checks/results, limitations and next handoff, then ends. Do not reuse a worker as an unbounded project manager.

A different short-lived reviewer examines that task's change plus necessary connected code, focusing on correctness, regressions, permissions/data risks and test value. Keep this review small and change-focused. Fix material findings, verify scoped checks and record acceptance for the final task SHA. Task workers do not run project-wide suites or merge to the project/main.

The orchestrator integrates accepted tasks into the milestone branch serially, verifies the resulting integration and records actual merge SHAs. A conflict resolution is new code: inspect and test it; invalidate affected review claims where necessary. Preserve unrelated commits and staging.

## Independent milestone gate

When its task collection is ready, dispatch a fresh isolated reviewer that did not implement the milestone. Use the existing `milestone-bouncer` skill/agent: one complete adversarial multi-lens milestone review, changed-file lint/format, union of scoped tests and risk-based expansion, findings reconciliation and exact-SHA accept/reject. A branch alone is not reviewer independence; use a fresh context and, when available, a different model/host.

No milestone enters the orchestrator/project branch before this acceptance. Fixes stay on the milestone branch, reviewed by the appropriate independent reviewer; sign-off follows the final diff. Do not repeat the complete milestone gate after every task or replace it with full-suite green. Modpipe worker/judge/reflection rules still apply to static asset jobs and do not establish in-game behavior acceptance.

## Project completion review sequence

1. **Assembly:** orchestrator proves all required milestones integrated, requirement/evidence coverage, dependency versions, playable progress and lifecycle/recovery. "Code done" is a candidate state, not a release.
2. **Review pair:** request one independent whole-project review (normally Claude or another non-Codex reviewer) plus an independent Codex review. Neither is replaced by the implementer's self-review. Give both the same project baseline/head, scope, tests/evidence and known limits. Actual tool/model identity must be recorded; unavailable review blocks that gate. Obtain explicit authorization before exporting private source to an external service.
3. **Reconcile until provisional sign-off:** maintain one finding ledger with severity, reproduction, owner, resolution, regression evidence and reviewer disposition. Resolve disagreements from evidence, not majority voting. Blockers must be fixed; majors fixed or explicitly waived by the applicable policy. Three repetitions of the same finding class trigger escalation rather than endless churn. Scope changes return to the user when consequential.
4. **Critique:** a fresh perspective checks user value, project priorities, usability, complexity, missed requirements and whether the demonstrated playable result merits completion. Record actionable issues separately from optional future scope.
5. **Adversarial code review:** an isolated reviewer deliberately challenges failure paths, cross-milestone interactions, races, security/data loss, lifecycle, resource use and acceptance loopholes. This is the requested project-level final pass; it does not replace earlier milestone gates.
6. **Final agreement:** implement accepted critique/adversarial fixes, run targeted regression plus relevant integration checks and obtain affected reviewers' confirmation. Any changed code invalidates sign-off for the old SHA; bind final acceptance to the new exact head. Re-review affected changes without blindly rerunning every earlier review. No project is complete with an open blocking finding or a stale signature.
7. **Integration/release:** only after final acceptance and merge authorization integrate into main, verify integration and serialize the minor-version checkpoint under [PROJECT-ORDER](PROJECT-ORDER.md#version-checkpoint-after-each-project). No push/publish unless separately authorized. Record next project/task and visible release notes.

## Durable state and resume

Canonical state: `docs/superpowers/workbenches/<project>/STATE.md`; finding ledger: `FINDINGS.md` beside it; review evidence: `reviews/`. These are reviewable project records, not LLM memory. Store no secrets/private asset bytes/capture binaries. Disposable traces/captures remain ignored, with links/hashes in the record.

Keep state on the orchestrator branch; task workers return handoff packets rather than concurrently editing it. Reviewer-owned artifacts must not be written as if authored by the orchestrator. Record signed AI attestations honestly; don't fabricate a human/model signature or imply a typed signature is cryptographic.

State must contain:

- Project ID, goal, spec/plan links, orchestrator/harness ownership, authorization scope and source of approval.
- Baseline/current project SHA, branch/worktree, milestone/task IDs and exact consumed contract versions.
- Each task's owner, file lease, dependencies, status, branch/base/result SHA, tests/demo evidence and focused review SHA/verdict.
- Milestone integration SHA, independent reviewer identity, check results, accept/reject and review artifact.
- Project-review and Codex-review identities/verdicts; provisional sign-off; critique/adversarial findings and final exact-SHA agreement.
- Blockers, unknowns, baseline failures, waivers with approving authority, live leases and release-version history.
- A single explicit `NEXT` action with owner, entry document, ready prerequisites and stop conditions.

Task states: `planned → ready → running → task-review → accepted → integrated`. Milestones: `assembling → milestone-review → accepted → integrated`. Project: `prepared → authorized → active → project-review → provisional-signoff → critique → adversarial-review → final-signoff → integrated → released`. `blocked` retains the prior stage and named dependency; failure never advances the state. Reject sends work to the responsible fix stage. A no-code planning workbench remains `prepared`, not `active`.

At every transition write the evidence and resulting SHA. If a referenced commit, ownership lease or input contract changes, mark affected acceptance stale before dispatch. On resume read state, inspect actual Git/worktrees/review artifacts and reconcile discrepancies; never trust a checked box without its evidence. Expired/abandoned leases require orchestrator reconciliation before reassignment. Do not overwrite another active owner's lease.

## Readiness and gate checks

Use these pressure cases when reviewing the workflow/skill:

| Situation | Required decision |
|---|---|
| Planning approved; no product implementation request | Prepare state/handoff only; no task implementation dispatch |
| Two workers need the same registry | One owner or serialized prerequisite; no parallel conflicting writes |
| Task passes scoped tests | Focused independent review, then milestone integration; no direct main merge |
| Implementer offers to approve its milestone | Dispatch a fresh independent bouncer |
| Reviewer unavailable or source export unauthorized | Mark that gate pending; continue only independent authorized work |
| Critique/adversarial fixes change the candidate SHA | Old sign-offs stale; verify fixes and obtain final affected acceptance |
| Resume state says accepted but Git/review head differs | Reconcile actual state and invalidate affected claims |
| Project accepted but no push authorization | Only authorized local integration/version action; no remote push |

> **END / NEXT:** prepare/resume the next authorized dependency-ready task from durable state. At final project acceptance update [PROJECT-ORDER](PROJECT-ORDER.md), its serialized version checkpoint and the next handoff. This document defines workflow; it does not start implementation.

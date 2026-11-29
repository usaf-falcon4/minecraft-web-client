---
name: prepare-new-workbench
description: Prepare or resume a project workbench before orchestrated milestone/task execution; initialize branch ownership, durable state, authorization and review handoffs. Does not itself authorize implementation or start product workers.
---

# Prepare new workbench

Read `AGENTS.md`, the `project-workflow` skill, `docs/superpowers/PROJECT-ORDER.md` and `docs/superpowers/WORKBENCH-WORKFLOW.md`. This skill prepares the user's harness → project orchestrator → short-lived task agents workflow; it is not permission to execute a plan.

1. Identify the requested project and existing spec/plan. Inspect Git/worktrees/changes and existing `docs/superpowers/workbenches/<project>/STATE.md`. Preserve unrelated work and do not start duplicate workbenches.
2. Record exact authorization (planning/setup versus implementation versus local merge versus external export/push). If implementation is not authorized, prepare documentation/readiness only. Ask only for missing information that cannot be determined from existing context and materially changes setup.
3. Select the smallest dependency-ready visible slice and milestones/tasks. Assign one orchestrator, exact task file ownership and shared-contract leases. Respect at most two independent active projects and available worker slots; no speculative task spawning.
4. Reuse compliant project-local `.worktrees/` checkouts. When branches/worktrees are needed and authorized, use project → milestone → task branch ancestry from the workflow document. Record baseline/heads before dispatch. Never create a noncompliant global worktree or edit main.

Check actual host delegation-tool/role availability, nesting depth and free slots before readiness claims. If nested delegation is unsupported, the orchestrator supplies task/reviewer packets and the harness launches independent sibling agents. Do not treat a role/tool declaration as a live orchestration test or silently replace independent agents with self-review.
5. Initialize/update `STATE.md` and `FINDINGS.md` using the workflow's required fields. Set `prepared` until implementation authorization exists; do not manufacture test/review results. Store no credentials, private asset bytes or recordings.

Use [the state template](references/state-template.md) for a new workbench; retain existing accepted evidence on resume. The canonical `project-orchestrator` agent provides the project owner's role; availability in a host must be verified before dispatch.
6. Define focused task review, independent milestone-bouncer, whole-project review plus independent Codex review, reconciliation, critique, final adversarial review and exact-head final agreement. Keep each gate's purpose distinct. Changes after review invalidate affected sign-offs.
7. Return readiness: state path, owners/leases, branches/SHAs, authorization, next task and dependencies, scoped checks/demo, required reviewers and blockers. End with explicit NEXT ownership; no automatic product-code start.

On resume, verify the actual Git heads and review artifacts against state. Reconcile stale inputs/signatures/leases before assigning work. One orchestrator writes shared state; workers return bounded handoffs and terminate after their dedicated task. They are not alone and must preserve others' changes.

Validate setup against the pressure cases in `WORKBENCH-WORKFLOW.md`. Run `agents:sync` after changing canonical `.agents/` sources, then `agents:check`. Generated tool copies are not edited by hand. Do not claim simulation of future agent behavior is a live orchestration test.

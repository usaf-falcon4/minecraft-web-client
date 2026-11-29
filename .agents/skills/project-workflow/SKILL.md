---
name: project-workflow
description: Use when changing code or project tooling in this repository, or preparing its tests, commits, feature integration or merge.
---

# Project workflow

For multi-task project setup/resume, use `prepare-new-workbench` and read `docs/superpowers/WORKBENCH-WORKFLOW.md`. The harness delegates one project to its orchestrator; short-lived workers own dedicated tasks and receive focused independent change review before milestone integration. Durable state and file leases belong to the orchestrator. Setup does not authorize implementation.

## Worktrees and branches

**Non-negotiable: every worktree lives inside the primary project folder's `.worktrees/` directory. Never use a global, sibling or temporary directory, even if a tool defaults there. Never develop or commit directly on `main`.**

Before editing, confirm the primary repository root, worktree, branch and existing changes. Reuse a suitable project-local worktree and ensure `.worktrees/` is ignored. Use tooling that honors this path. If the host prevents compliant placement, report the blocker; urgency never permits another location or editing `main`.

Create `codex/feature/<feature>` from `main` in `<project>/.worktrees/<feature>/`. Each task uses `codex/task/<feature>-<task>` in `<project>/.worktrees/<feature>-<task>/`, based on the feature branch. Attach a branch before editing a detached checkout. Assign parallel file ownership; serialize shared-contract edits.

For projects with multiple milestones, create `codex/milestone/<project>-<milestone>` from the feature/project branch and `codex/task/<project>-<milestone>-<task>` from that milestone, using compliant project-local worktrees. The preceding single-feature convention is the explicit single-milestone case. Independently accepted milestones integrate into the project branch; tasks never bypass that gate.

Before final project/main integration, follow the linked workflow's project review + independent Codex review, reconciliation, critique, adversarial pass and final exact-head agreement. A provisional review does not waive later findings; changed code invalidates affected sign-offs. Record all actual reviewer identities and evidence, not fabricated signatures. At most two independent projects may run concurrently; one integrator serializes shared contracts and release versions.

Hierarchy: **project → milestone (collection of tasks) → task**. Integrate finished tasks into the milestone/feature branch with light verify only. **Do not** merge a milestone into the project until the `milestone-bouncer` agent/skill completes one adversarial/multi review, fixes are in, changed-file lint/format is clean, confidence-expanded tests pass, and consensus sign-off is `accept`. That gate runs once per milestone merge — not after every task. Prefer a fresh context / other host (Codex or Claude) for the bouncer when available; optional slash `/review-bugbot` and `/review-security` feed the sign-off but do not replace it.

Preserve the primary checkout and unrelated work; coordinate shared-history rewrites and respect publishing authorization.

## Code and tests

- Follow existing style, naming, architecture and directories. Keep edits bounded and preserve accepted behavior and visuals.
- Reuse extension points. Where repeated functionality or a concrete next extension warrants it, prefer a small registry, registration function, interface or data-driven definition over scattered cases. Validate inputs and duplicate IDs; define ownership and cleanup. Avoid speculative frameworks.
- Every permanent test protects a named requirement, regression, invariant or material risk. **100% value added means every test earns its maintenance cost, not an arbitrary coverage percentage.** Avoid implementation-mirroring, redundant or mock-only tests.
- Disposable tests, scripts, experiments and captures belong in ignored `.tmp/`. Production code, durable tests and docs belong in established directories. Required modpipe evidence retains its prescribed location and lifecycle.
- **Scoped checks during tasks.** Run tests, lint and format only for the files/modules the task changed. Do **not** run the full repository suite mid-task. At milestone time the bouncer expands from the union of scoped tests toward neighboring risk, then optionally broader suites. Use this project's tools from `AGENTS.md`; `pnpm test-unit --run` avoids watch mode when a full unit run is actually warranted. Report actual outcomes and baseline failures; never weaken checks to pass.
- Verify visible changes through the player's entry point in the served build. Record motion; unit tests and HTTP success alone do not prove visual quality or playability.

## Logical commits

Inspect status and both diffs. Group one coherent change with its tests and docs. Stage explicit paths or hunks; preserve unrelated edits and existing staging. If separation is unsafe, leave the task uncommitted and explain. Never bulk-stage for cleanliness or include secrets, restricted assets or unfinished work as completed.

Use `type(scope): imperative summary`, e.g. `fix(renderer): preserve entity pose during reload`. Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`. Add why, validation and limitations when useful. Review `git diff --cached` before committing. This skill supplies the convention, not a commit command or enforcement hook.

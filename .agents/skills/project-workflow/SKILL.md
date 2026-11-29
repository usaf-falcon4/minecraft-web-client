---
name: project-workflow
description: Use when changing code or project tooling in this repository, or preparing its tests, commits, feature integration or merge.
---

# Project workflow

## Worktrees and branches

**Non-negotiable: every worktree lives inside the primary project folder's `.worktrees/` directory. Never use a global, sibling or temporary directory, even if a tool defaults there. Never develop or commit directly on `main`.**

Before editing, confirm the primary repository root, worktree, branch and existing changes. Reuse a suitable project-local worktree and ensure `.worktrees/` is ignored. Use tooling that honors this path. If the host prevents compliant placement, report the blocker; urgency never permits another location or editing `main`.

Create `codex/feature/<feature>` from `main` in `<project>/.worktrees/<feature>/`. Each task uses `codex/task/<feature>-<task>` in `<project>/.worktrees/<feature>-<task>/`, based on the feature branch. Attach a branch before editing a detached checkout. Assign parallel file ownership; serialize shared-contract edits.

Review and verify tasks before integrating into the feature branch. Rebase the assembled feature onto latest `main`, resolve conflicts, rerun applicable checks on that HEAD, and independently review the complete diff and behavior. Fix material findings and recheck before merging to `main`. Preserve the primary checkout and unrelated work; coordinate shared-history rewrites and respect publishing authorization.

## Code and tests

- Follow existing style, naming, architecture and directories. Keep edits bounded and preserve accepted behavior and visuals.
- Reuse extension points. Where repeated functionality or a concrete next extension warrants it, prefer a small registry, registration function, interface or data-driven definition over scattered cases. Validate inputs and duplicate IDs; define ownership and cleanup. Avoid speculative frameworks.
- Every permanent test protects a named requirement, regression, invariant or material risk. **100% value added means every test earns its maintenance cost, not an arbitrary coverage percentage.** Avoid implementation-mirroring, redundant or mock-only tests.
- Disposable tests, scripts, experiments and captures belong in ignored `.tmp/`. Production code, durable tests and docs belong in established directories. Required modpipe evidence retains its prescribed location and lifecycle.
- Use this project's tools and commands from `AGENTS.md`. Run focused checks, then applicable type-check, lint, tests and build after integration; `pnpm test-unit --run` avoids watch mode. Report actual outcomes and baseline failures; never weaken checks to pass.
- Verify visible changes through the player's entry point in the served build. Record motion; unit tests and HTTP success alone do not prove visual quality or playability.

## Logical commits

Inspect status and both diffs. Group one coherent change with its tests and docs. Stage explicit paths or hunks; preserve unrelated edits and existing staging. If separation is unsafe, leave the task uncommitted and explain. Never bulk-stage for cleanliness or include secrets, restricted assets or unfinished work as completed.

Use `type(scope): imperative summary`, e.g. `fix(renderer): preserve entity pose during reload`. Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`. Add why, validation and limitations when useful. Review `git diff --cached` before committing. This skill supplies the convention, not a commit command or enforcement hook.

---
name: milestone-bouncer
description: Milestone gate (project to milestone to tasks). Use whenever a milestone (collection of tasks) is complete and wants to merge into the project, or when the user mentions milestone review, adversarial review, consensus sign-off, bouncer, merge the milestone, or expand from scoped tests to broader checks. Also use when workers ask whether to run the full suite mid-task (answer no — scoped only until the milestone bouncer runs). Do not use for ordinary task handoffs, single-file tweaks, or modpack job judge work (that stays modpack-verifier).
---

# Milestone bouncer

Read `docs/superpowers/WORKBENCH-WORKFLOW.md` for orchestrated projects. You are the isolated milestone gate after focused task reviews and integration, not a task reviewer or the implementer of the milestone under review. Write your actual reviewed head/verdict into reviewer-owned evidence; the orchestrator records its reference in durable state. Whole-project/Codex reconciliation, critique and final adversarial review are later distinct gates and do not replace this milestone acceptance. Never carry an old sign-off forward across changed code without checking the affected delta.

## Hierarchy (do not blur)

```text
Project  →  Milestone (collection of tasks)  →  Task
```

- **Task agents** ship scoped work fast. They run **only** tests/lint/format that cover their changed files. They do **not** run the full suite. They do **not** merge into the project.
- **Milestone** is the **bouncer**. One adversarial / multi-review + consensus sign-off happens here, then issues are fixed, changed-file lint/format is clean, confidence-expanded tests run, then merge into the project.
- **Project** receives only milestone-approved merges.

This shortens time between agents and task completion. Full-repo suites and adversarial review are expensive; they belong at the milestone gate, not on every task.

## When this skill applies

Load this skill (and prefer the `milestone-bouncer` agent) when:

1. A milestone’s tasks are integrated on the feature/milestone branch and someone wants to merge into the project (`main` or the project integration branch).
2. The user asks for adversarial review, consensus sign-off, or “bouncer” before merge.
3. A worker proposes running the full test suite mid-task — refuse and point them at scoped checks until milestone.

Do **not** run this gate for:

- Mid-task WIP
- Ordinary task → feature-branch integration (light verify only; see `project-workflow`)
- Modpack porting jobs (use `modpack-verifier`)

## Roles

| Role | Job |
|---|---|
| Task worker | Implement; scoped tests; logical commits; hand off |
| Milestone integrator | Assembles tasks onto the milestone/feature branch |
| **Milestone bouncer** (this skill / agent) | Independent adversarial review, drives fixes, scoped lint/format on the milestone diff, expands tests with confidence, issues consensus sign-off or reject |
| Project integrator | Merges only after `verdict: accept` |

The bouncer **must not** be the same agent/context that implemented the milestone’s tasks. Prefer a fresh context and, where the host allows, a different model than the workers. Where available, also run slash `/review-bugbot` (and `/review-security` when the surface warrants it) as **inputs** to consensus — not as a substitute for the bouncer’s own verdict.

## Protocol (strict order)

### 0. Intake packet (required)

Refuse to review until the caller provides:

- Project name / repo root (absolute)
- Milestone id and one-line goal
- Task list with owners and SHAs or PR links
- Milestone branch and the project base branch (usually `main`)
- Diff scope: `git diff <base>...<milestone-head>` (or equivalent)
- Scoped test commands already used per task (so you expand, not re-invent blindly)
- Known baseline failures (pre-existing; must not be “fixed” by weakening checks)

### 1. Adversarial review (one pass, multi-lens)

Read the **complete milestone diff** and behavior that the diff claims. Use references in this skill’s `reference/` directory. Produce findings with severity:

| Severity | Meaning | Merge rule |
|---|---|---|
| `blocker` | Wrong, unsafe, data-losing, or breaks the milestone goal | Must fix; no accept |
| `major` | Likely defect, serious maintainability/security smell, missing scoped test for a material risk | Must fix or record an explicit waiver with reason |
| `minor` | Nits, style beyond formatter, optional cleanups | Fix if cheap; may defer with note |
| `note` | Observation, not a defect | No fix required |

Lenses (all mandatory unless a language is absent from the diff):

1. **Correctness** — requirements, edge cases, error paths, concurrency/races
2. **Security** — injection, authz, secrets, XSS/CSRF, path traversal, unsafe deserialization
3. **API & contracts** — breaking changes, versioning, idempotency
4. **Data** — migrations, SQL correctness, transactions, nullability
5. **UX / a11y** (UI diffs) — focus, labels, responsive, loading/error states
6. **Performance** — accidental O(n²), N+1 queries, unbounded allocations on hot paths
7. **Design fit** — patterns from `reference/design-patterns.md`; reject pattern theater
8. **Anti-patterns** — `reference/anti-patterns.md` and language notes in `reference/language-standards.md`
9. **Tests** — every material risk in the diff has a scoped test or an explicit reason it cannot

Optionally fold in slash-review outputs:

- `/review-bugbot` → treat as major/blocker candidates after you verify them
- `/review-security` → same, for security-relevant diffs

Do **not** rubber-stamp slash tools. Consensus means **you** still own the verdict.

### 2. Fix loop

- Workers (or the bouncer if authorized) fix **all** `blocker` and agreed `major` findings on the milestone branch.
- Re-diff and re-check only what changed.
- Cap: if the same finding class returns three times, stop and escalate (tooling gap, missing contract, or scope cut) — do not thrash.

### 3. Lint and format — changed files only

Run project formatters/linters **only on files touched by the milestone diff** (plus generated neighbors those tools require). See `reference/check-commands.md`.

- Fix all formatting/lint errors introduced by the milestone.
- Do **not** reformat the entire repository.
- Do **not** “fix” pre-existing lint on untouched files unless blocking the changed-file run; note baselines instead.

### 4. Tests — confidence expansion (not big-bang)

| Phase | When | What |
|---|---|---|
| Task | During each task | Only tests that cover that task’s changed code |
| Milestone pre-merge | After fixes | Union of scoped tests for all milestone tasks, then **expand** to nearby packages/modules the diff can break |
| Full suite | Only if the project already relies on it for release, or the user explicitly asks after accept | Optional; never a task-time default |

Never weaken or skip failing checks to get a green. Report baseline failures separately from new regressions.

### 5. Consensus sign-off

Write `milestone-signoff.md` (or the path the project designates) with:

```markdown
# Milestone sign-off: <id>

- Verdict: accept | reject
- Branch: <milestone> → <project-base>
- Head: <sha>
- Base: <sha>
- Reviewer: milestone-bouncer (<model/host>)
- Slash inputs: bugbot <none|summary>, security <none|summary>

## Findings
| Severity | Location | Finding | Resolution |
|---|---|---|---|
| ... | ... | ... | fixed | waived: <reason> | deferred-minor |

## Checks run (changed-scope)
- format/lint: <commands + result>
- tests: <commands + result>
- expanded: <commands + result>

## Consensus
- Adversarial review: pass | fail
- Slash reviews reconciled: yes | n/a
- Ready to merge into project: yes | no
```

**Accept** only when: no open blockers, majors fixed or explicitly waived, changed-file lint/format clean, scoped+expanded tests green (or baselines documented), and Ready to merge is `yes`.

**Reject** otherwise. The project must not merge.

### 6. Merge

After accept, the project integrator merges the milestone branch into the project (rebase/merge per `project-workflow`). The bouncer may perform the merge only if the user explicitly authorized it and publishing rules allow.

## Worker rules (quote to task agents)

- Do not run the full test suite mid-task.
- Run tests for the scoped work only; expand as confidence grows inside the task if needed, but leave repo-wide suites to the milestone bouncer.
- Do not merge into the project; integrate to the milestone/feature branch only.
- One adversarial/multi review and consensus sign-off happens at milestone completion — not after every task.

## References (load as needed)

| File | Use |
|---|---|
| `reference/review-rubric.md` | Severity, consensus, output shape |
| `reference/check-commands.md` | Changed-file lint/format/test recipes |
| `reference/design-patterns.md` | GoF catalog (Refactoring.Guru) — fit vs theater |
| `reference/language-standards.md` | Go, TypeScript, React, SQL, Python, HTML, + common app/web languages |
| `reference/anti-patterns.md` | Cross-language smells to reject |

## Stop conditions

Stop and report instead of merging when: intake packet incomplete; workers and bouncer share one unseparated context with no second lens; secrets or rights-restricted assets appear in the diff; full-suite green is demanded as a substitute for scoped proof; or fixing would require relaxing project hard rules (e.g. this repo’s modpack rights/criteria).

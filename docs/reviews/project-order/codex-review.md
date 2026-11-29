# Independent milestone review: project order and workbench instructions

- Verdict: accept (documentation/instructions scope; PO-C1 resolved)
- Final reviewed head: `662f8a12e7462be398ffc28829570c39f6eeedb4`
- Initial candidate head: `4741c7026073d244e38d34cb02dd70ac1fc4c0f5`
- Effective review base: `c0be248d57f39fe771226bd4a905f7c3fac3475b`
- Named changes reviewed: `9d2aa9ab` and `1f4d7e95`, plus the later ecology addition to PROJECT-ORDER for roadmap coherence.
- Branch: `codex/task/project-order`
- Main at intake: `b6494ea5`; its merge base with the candidate is the effective review base above.
- Author: parent Codex. Reviewer/signature: **Codex milestone-bouncer**, independent agent `/root/world_ecology_review`, 2026-11-28. Typed AI attestation, not a cryptographic signature.
- Slash inputs: none.

## Scope

Independent documentation/instructions milestone review of canonical agent/skill additions, generated copies, AGENTS/CONTRIBUTING changes, PROJECT-ORDER/WORKBENCH-WORKFLOW, marked navigation wrappers and the communications agreement provenance note. No product code, generator implementation, runtime/media/performance acceptance or release version change is included.

The caller's initial `62872875...1f4d7e95` range also contains earlier inherited product, bundle and handoff-script commits. Those are explicitly excluded: the caller confirmed they already exist on main, and `git diff b6494ea5...4741c7026073d244e38d34cb02dd70ac1fc4c0f5 --stat` shows only 46 documentation/agent-instruction files. Integration must still check the actual main first-parent diff before merging.

The ecology proposal has a separate independent exact-head review in `docs/reviews/world-ecology/codex-review.md`; its architecture was not re-reviewed here. This reviewer does not approve its own review artifact. Later unrelated main changes and inherited code are outside this attestation.

## Ordered findings

| ID | Severity | Location | Finding and required revision | Disposition |
|---|---|---|---|---|
| PO-C1 | major | `.agents/agents/project-orchestrator.md:4`; generated `.claude/agents/project-orchestrator.md:4` | The original explicit Claude tool allowlist omitted `Agent`/`Task`, preventing the role's required worker/reviewer dispatch. Required canonical delegation access, actual capability/depth checks and harness fallback preserving independence. | Fixed in `662f8a12e7462be398ffc28829570c39f6eeedb4`. `Agent` is present in canonical/generated Claude allowlists; orchestrator, preparation skill and workflow require actual role/tool/slot/depth checks and bounded sibling-dispatch packets to the harness when unavailable. Self-implementation/self-review and permission/limit bypass are forbidden. Generated copies verified. |

Official [Claude Code subagent capability documentation](https://code.claude.com/docs/en/sub-agents#restrict-which-subagents-can-be-spawned) confirms that omitting `Agent` from an explicit tool list prevents delegation; it also documents runtime nesting limits. Generated-file equality alone does not establish usable orchestration capabilities.

No open blocker or major findings in the reviewed scope.

## Adversarial assessment

- Authorization is explicit and separated into preparation, implementation, local integration and publishing/export. Planning/setup cannot dispatch product implementation. The templates start as prepared and leave acceptance/results pending.
- Task, milestone and project branches have explicit ancestry inside the project-local `.worktrees/`. One orchestrator owns durable state and file/contract leases; shared integration and release allocation are serialized. A separate branch alone does not prove independence.
- Focused task review, independent milestone acceptance, whole-project/Codex review, reconciliation, critique, adversarial review and final affected-head agreement remain distinct. Unavailable reviewers block their gate; no fabricated identities or carried-forward stale signatures are allowed.
- Resume requires actual Git/artifact/contract reconciliation; failure retains stage and dependency rather than advancing acceptance. Reviewers own their artifacts; the orchestrator references their evidence.
- Roadmap counts distinguish converted, registered and accepted in-game subjects with applicable evidence. Existing source denominators, modpipe ownership/rights and worker/judge separation are preserved. Full P2 closure is not replaced by a successful sample or P3 completion.
- Versioning applies to complete accepted delivery projects, with no minor bump for documentation/tasks/extraction-only progress. The actual release baseline remains unresolved rather than assuming `0.0.0-dev` is approved; concurrent projects allocate versions serially. WORKBENCH-WORKFLOW additionally requires final project review and merge authorization.
- The ecology roadmap addition preserves P1/P2/P3 and the two-project bound. It does not dispatch five projects or introduce a new underground dimension.

## Checks run

- Read AGENTS.md; milestone-bouncer and its five references; canonical prepare-new-workbench, state template, project-orchestrator and project-workflow; complete named instruction/workflow changes and wrapper deltas. Inspected the existing synchronization implementation to confirm source-to-generated mapping.
- Direct repository binary equivalent of `pnpm agents:check`: `C:/Users/parke/Documents/github/minecraft-web-client/node_modules/.bin/tsx.cmd scripts/syncAgentConfigs.ts --check` — pass: 7 skills, 4 agents, 38 generated files.
- `git diff --check b6494ea5...4741c7026073d244e38d34cb02dd70ac1fc4c0f5` — pass.
- Read-only Node/Git comparison: all 18 wrapped documents preserve their original canonical Git body bytes exactly. Historical communications signatures therefore remain confined to their reviewed bodies; the new agreement note correctly excludes later navigation from those signatures.
- Read-only added-link check: 70 added relative links/heading anchors resolve. Changed Markdown fences are balanced.
- Product tests: not applicable and not run. No live orchestration, implementation, browser, media, source-parity or performance result is claimed. No baseline documentation failure was supplied or found.

## Focused fix verification and final signature

- Reviewed the complete eight-file PO-C1 fix delta from `4741c7026073d244e38d34cb02dd70ac1fc4c0f5` to `662f8a12e7462be398ffc28829570c39f6eeedb4`; changes are canonical/generated agent/skill text and the workflow clarification only.
- Re-ran the direct `agents:check` command: pass, 7 skills, 4 agents, 38 generated files. Independently inspected the generated Claude allowlist.
- `git diff --check b6494ea5...662f8a12e7462be398ffc28829570c39f6eeedb4`: pass. No product tests were required by this prose/configuration fix; this is configuration readiness, not proof of live orchestration.
- An uncommitted seeded-world roadmap expansion in PROJECT-ORDER appeared during final verification and belongs to another workstream. It is explicitly excluded from this exact-commit acceptance. Its integration requires appropriate separate review; it was preserved unchanged.
- **Final verdict/signature: accept — Codex milestone-bouncer**, independent agent `/root/world_ecology_review`, 2026-11-28, exact committed head `662f8a12e7462be398ffc28829570c39f6eeedb4`, for the documentation/instructions scope defined above.

## Consensus

- Adversarial review: pass; PO-C1 resolved.
- Slash inputs reconciled: n/a.
- Ready to merge documentation/instructions: yes for this exact committed scope, subject to existing project-level authorization/review requirements and an actual integration diff check excluding unrelated changes.
- Required next action: integrator preserves separate work, records this reviewer-owned acceptance and verifies the intended main integration diff. This reviewer has not merged or pushed anything.

# Independent Codex review: world ecology and generation proposal

- Verdict: accept (documentation/design scope only; all findings resolved)
- Reviewed head: `b71a8801863452a5f690ce9f6e97386140ed1b4c`
- Initially reviewed head: `b07121bbb34e0874f61958d263ce7a37647cb8f4`; final verification reviewed only the affected documentation delta.
- Review base: `1f4d7e95`
- Branch: `codex/task/project-order`
- Project: `minecraft-web-client`
- Author/owner of proposal: parent Codex; reviewer is a separate agent/context.
- Reviewer/signature: **Codex milestone-bouncer**, independent review agent `/root/world_ecology_review`, 2026-11-28. This is an AI attestation, not a cryptographic signature.
- Slash inputs: none.

## Scope and verdict meaning

Reviewed the complete three-file diff: the world ecology/generation research proposal, companion W0–W4 program and addition to PROJECT-ORDER. Acceptance means these documents are suitable to retain as a research-stage architectural proposal. It does not authorize implementation, merging, pushing, installing dependencies or exporting assets. It is not implementation, runtime, media, Java parity, statistical or performance acceptance.

## Ordered findings

| ID | Severity | Location | Finding and concrete revision | Disposition |
|---|---|---|---|---|
| WE-C1 | minor | Original program `:36`, `:50`; research proposal `:18` | Existing S7 owns generation/scheduling contracts; W1/W2 needed an explicit mapping preserving one authority, consumers and tests. | Fixed in `b71a8801863452a5f690ce9f6e97386140ed1b4c`: program invariant `:18` and research section `:37` explicitly bind W0–W4 to S7 through providers/adapters, preserve `rewriteExisting: false` and reference traces, require one interface owner and serialized consumer/test updates before dispatch, and link the existing S7 task. Verified independently. |

No blocker or major findings. Research-stage open gates are not treated as already established guarantees.

## Adversarial assessment

- Authority/data/replay: worker plans remain data; the host owns commits, populations and behavior. Whole-footprint checks, input revisions, idempotency, preserved old terrain/player edits and dormant module state align with the existing transaction/checkpoint/lifecycle contracts. Detailed read-set, cross-chunk commit and crash-recovery tests remain implementation responsibilities.
- Determinism/seams: seed width, keyed feature streams, stable candidate arbitration, macro-edge contracts, negative coordinates, worker/request ordering and version transitions are named. The proposed hydrology is explicitly a hypothesis requiring a bounded prototype, rather than a proven backend capability. W1-A/B and W3-A/B provide evidence gates before content expansion.
- Policy: hard denies cannot be overridden by weights; generation, spawning, movement, edits and arrival are separate operations. Concrete fence defaults and conflict/boundary semantics remain explicitly gated before detailed execution. Their unresolved values do not block this research-stage document.
- Ecology/source versions: weights, attempts, group sizes, caps and observed frequency are distinguished. Pinned legacy/modern evidence is required; current modern generator metadata and NeoForge design references are explicitly insufficient to establish modpack parity. Statistical methods and denominators must freeze before judging.
- Dependency/lifecycle: W0 depends on existing authority/identity/saves; W1/W2 may proceed only after accepted shared contracts, with shared changes serialized. W3/W4 consume independently accepted capabilities rather than requiring all earlier content to close. No explicit dependency cycle was found. W0-A inventories requirements; W0 exit does not falsely require every source behavior to be captured. P1/P2/P3 and the two-project bound are preserved.
- Scope/value: Overworld underground remains in the Overworld; Nether has separate storage/access/environment and safe disable/return requirements. Small visible cohorts prevent the research program from turning into a prerequisite for all playable content.
- Security/design fit: definitions reference approved bounded providers; unknown operators/dependencies/cycles/duplicate ownership are rejected. No executable rule runtime, framework, dependency or source asset was added. UI/a11y and hot-path performance are future product gates, not observable changes in this diff.

## Checks and evidence

- Read repository AGENTS.md, project-workflow, milestone-bouncer and all five review references; read the workbench workflow and existing shared contracts, authority/worlds, content integration and relevant S7 task.
- `git diff --check 1f4d7e95...b07121bbb34e0874f61958d263ce7a37647cb8f4`: pass.
- Changed-document relative-link/fence check: pass; all 23 relative links resolve and code fences are balanced. No repository Markdown formatter/linter is declared in package scripts; no broad formatter was introduced.
- Verified local source anchors in `src/createLocalServer.ts`, `src/worldgen/worker.ts`, `src/worldgen/datapack.ts` and `src/opencraft/worldgen/classic.ts`. Verified installed package metadata in the primary checkout: `minecraft-worldgen` version 0.1.7 describes modern 1.21+/26.x generation. The review worktree has no local node_modules copy.
- Checked [NeoForge 1.21.1 biome modifiers](https://docs.neoforged.net/docs/1.21.1/worldgen/biomemodifier/): separate spawn weights/group sizes and placement restrictions support the limited architectural citation. Checked [Red Blob drainage-basin exploration](https://www.redblobgames.com/x/1723-procedural-river-growing/): its experimental status and terrain/drainage consistency difficulty support the proposal's stated caution. The GitHub generator page fetch failed; local package metadata and source imports supplied the limited integration evidence instead.
- Scoped/expanded runtime tests: not applicable to a Markdown-only proposal; none run. No performance, visual, real-source runtime or statistical result is claimed. No known baseline documentation failures were supplied or discovered.

## Focused final verification

- Verified commit `b71a8801863452a5f690ce9f6e97386140ed1b4c` has parent `b07121bbb34e0874f61958d263ce7a37647cb8f4`; delta is five added Markdown lines in the two proposal documents.
- Read the full affected delta against WE-C1 and existing S7 interfaces. The new text resolves the ownership/consumer ambiguity without adding a second authority or changing accepted product contracts.
- New S7 relative link target and exact heading anchor: pass.
- `git diff --check b07121bbb34e0874f61958d263ce7a37647cb8f4..b71a8801863452a5f690ce9f6e97386140ed1b4c` and the final base-to-head diff: pass.
- No runtime tests were run or warranted by this clarification. No unrelated proposal material was reopened.
- Final exact-head verdict/signature: **accept — Codex milestone-bouncer**, independent agent `/root/world_ecology_review`, 2026-11-28, for `b71a8801863452a5f690ce9f6e97386140ed1b4c`, documentation/design only.

## Consensus

- Independent adversarial documentation review: pass.
- Slash reviews reconciled: n/a.
- Ready to retain/integrate this documentation proposal: yes; WE-C1 resolved, no open findings.
- Ready to implement or accept product behavior/performance: not assessed and not authorized by this review.
- Any changed proposal head requires focused affected-delta verification and a new exact-head attestation.

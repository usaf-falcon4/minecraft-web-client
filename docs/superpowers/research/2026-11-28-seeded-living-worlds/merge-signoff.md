# Milestone sign-off: seeded living worlds research integration

- Verdict: accept
- Branch: `codex/feature/animation-weather-research` → `main`
- Reviewed content head: `691fe206b7e636ec2595b6095d6eed434f067db3`
- Project base: `86ac8d657108a144c54e6f22a65dbb2d1bfca0bc`
- Reviewer: milestone-bouncer, independent Codex `merge_gate` context; did not author the research or fixes.
- Slash inputs: bugbot none; security none.
- Scope: local integration of 17 Markdown/JSON documentation files, including the project-order additions and four documents' navigation wrappers. This reviewer-owned record is additional merge evidence.

## Findings

| Severity | Location | Finding | Resolution |
|---|---|---|---|
| major | `biome-research.json`, five Nether biome rows | Scalar `carvers` values were counted by string length, reporting 21 references instead of one. | Fixed in `c155eba3`: all five counts are now one. Author reports all 65 summaries re-fetched and every computed field compared, with no other mismatches. Reviewer independently verified all five affected source declarations and summaries, plus array and empty-array cases. |
| note | Research evidence and proposed implementation | Older Java bodies, target mapping signatures, declarative data, moving sources, cached artifact self-description and unexecuted runtime claims have distinct evidence status. Exact 1.21.4 oracle/runtime, generator source access, full behavior/resource closure and rights remain unresolved. | Explicitly retained; documentation acceptance does not certify these future capabilities. |
| note | Final base and project-order companion | Main advanced during review. The feature merged that baseline and incorporated only the separately reviewed 17-line project-order addition, originally `d9b33e3f`. | Final three-dot diff contains exactly the 17 authorized documentation files. Unrelated workflow/product changes already in the new main baseline are outside this acceptance. |

No blocker or major remains open. No waiver was used.

## Checks run (changed scope)

- Read `AGENTS.md`, project-workflow, milestone-bouncer and all five review references. Read the newly integrated `WORKBENCH-WORKFLOW.md` and inspect the instruction delta when main advanced.
- Read the complete research/design/plan and structured inventories, the prior independent planning review, final navigation delta and project-order context. Review covers correctness, evidence/data contracts, rights/security boundaries, design fit, bounded work, future lifecycle/authority acceptance and test adequacy. No shipped UI or executable-code surface changes.
- `git diff --check 86ac8d657108a144c54e6f22a65dbb2d1bfca0bc...691fe206b7e636ec2595b6095d6eed434f067db3`: pass. Project lint targets executable source; no configured Markdown/JSON formatter was found, so no unrelated formatter or dependency was introduced.
- PowerShell changed-file/relative-link validation: pass; 17 documentation files, 14 Markdown files and 73 existing relative-link targets. Navigation's project-order path now exists in the integrated baseline. No asset bytes, product code, dependency or release-version files enter this diff.
- `ConvertFrom-Json` and inventory/provenance assertions: pass for all three JSON files; 170 unique source IDs and URLs; 65 unique biome IDs exactly match both coverage-index sets; every biome source ID/URL/ref/blob relationship and explicit unverified runtime status is consistent.
- Confidence expansion: `Get-FileHash -Algorithm SHA256` independently matches all 13 cataloged application/package/renderer file identities in the primary checkout.
- Independent pinned-source expansion through GitHub: basalt deltas, crimson forest, Nether wastes, soul sand valley, warped forest, plains and the End. Compare climate, category species, music/ambient references, particles, feature-step counts and normalized carver counts: seven samples, zero mismatches. [Pinned scalar example](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/worldgen/biome/basalt_deltas.json), [array example](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/worldgen/biome/plains.json), [empty-array example](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/worldgen/biome/the_end.json).
- No product tests, Java execution, installation, gameplay/audio captures or full-repository suites: the milestone changes documentation only. Baseline failures in the applicable document checks: none. An initial raw web fetch missed its cache; the GitHub connector supplied the actual pinned source evidence.

## Consensus

- Adversarial review: pass after the scalar-count correction and affected-delta recheck.
- Prior independent planning findings: reconciled in `review.md`; no unresolved material finding in this merge scope.
- Slash reviews reconciled: n/a.
- Ready to merge into project: yes, for these documentation changes and reviewer evidence only.

This is a documentation milestone acceptance. It does not authorize implementation, installation, runtime execution, publication or remote push, and does not claim completion/release of the proposed product projects. No version bump is warranted. The project integrator owns the user-authorized local merge and its final integration check.

# Review rubric and consensus

## Diff under review

Always review `git diff <project-base>...<milestone-head>` (three-dot), not a single task commit. Include new/renamed files. Ignore generated noise unless the milestone owns the generator.

## Severity decision tree

1. Could this lose data, leak secrets, or grant unauthorized access? → `blocker`
2. Does this break the stated milestone goal or a caller contract? → `blocker`
3. Is there a realistic failure mode without a scoped test or guard? → `major`
4. Is this a serious maintainability/security smell that will cost the next milestone? → `major`
5. Pure taste / optional cleanup? → `minor`
6. Useful context only? → `note`

When unsure between major and minor, choose **major** if the code is on a user/network/data path; otherwise minor.

## Multi-review consensus

Consensus is reached when:

1. The bouncer’s own adversarial pass is complete.
2. Optional slash reviews (`/review-bugbot`, `/review-security`) are either n/a or their verified findings are in the table with resolutions.
3. No unresolved `blocker`.
4. Every `major` is `fixed` or `waived: <reason>` (waiver must name risk accepted and who accepts it — default: user).
5. Changed-file lint/format is clean for the milestone diff.
6. Scoped + expanded tests pass (baselines listed, not ignored).

Disagreement between slash tools and the bouncer: the bouncer investigates the concrete code. Drop false positives with a one-line reason; keep true positives.

## What “one adversarial review” means

Exactly **one** milestone-level adversarial gate per merge into the project — not one per task. Inside that gate you may use multiple lenses and slash tools; you do not reopen a second full adversarial cycle unless the fix round materially expands scope (new feature surface). Material scope expansion → new findings on the delta only, not a ground-up rewrite of the sign-off.

## Sign-off authority

Only `milestone-bouncer` (this skill/agent) writes `Verdict: accept` for project merge. Task agents may say “task done”; that is not project merge authority.

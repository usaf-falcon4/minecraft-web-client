---
name: modpack-job-reflect
description: Hand off a built modpipe job to the independent judge, take in the review verdict, write the post-verdict reflection, close the job and promote recurring lessons into tooling. Use when a modpack job is built and ready for review, after a modpack-verifier verdict, or when updating docs/modpack-parity-spec/LESSONS.md.
---

# Handoff, review intake and reflection

## Handoff (worker)

1. `docs/modpack-parity-spec/jobs/<id>/handoff.md` was created with the job. Replace every `TODO(modpipe)` with facts:
   - changed files and the package path;
   - covered ids (or "see manifest.json, N assets");
   - decisions and assumptions, separating observed from inferred;
   - checks run, with the validate result, `buildDigest` and determinism;
   - evidence: `report.json`, `capture --repeat 2 --verify` results and `capture.json` hashes;
   - the animation dossier: `pnpm modpipe dossier check --job <id>` result, or "no animated or behavior assets";
   - known gaps: unknown-tier items, vacuous (0/0) checks, out-of-batch references, OBJ without MTL, behaviour sidecars that need runtime code;
   - the proposed next step.
2. `pnpm modpipe job handoff --job <id>`. It refuses while placeholders remain, the job isn't built, or the batch has animated or behavior assets and the animation dossier is missing, incomplete or contradicts the files.
3. Hand the judge only the job id. Don't pass your reasoning, transcript or opinions; the judge works from artifacts.

## Review (judge, `modpack-verifier`)

The judge runs `review rerun`, spot-checks against the JAR, writes `review.md` and `review.json`, then runs `review verify`. That sets the job to `accepted` or `rejected`. Accepting requires a passing re-run, at least one spot check, no blocking findings and every approved waiver listed.

`review.json` findings carry a `severity` and a `category`: `digest-drift`, `missing-reference`, `scope-drift`, `identity`, `metadata-mismatch`, `precedence-unresolved`, `rights`, `tolerance-change`, `nondeterminism`, `evidence-missing`, `tooling-gap`, `process`, `visual` or `other`.

## Reflection (worker, after the verdict)

```bash
pnpm modpipe reflect --job <id>     # creates reflection.md prefilled with the judge's findings
```

Fill every section:

- **What went wrong**: root causes, not symptoms. "Nothing" needs a reason.
- **Estimate vs actual**: batch size and effort, planned against real.
- **Checks that were missing**: what a validator should have caught before the judge did.
- **Proposed improvements**: one bullet each, exactly in the form `- [validator|cli|skill|agent|process] <concrete change>`. These are parsed into LESSONS.md.

Then run `pnpm modpipe reflect --job <id>` again to regenerate `LESSONS.md`, and close with `pnpm modpipe job close --job <id>` (requires an accepted review and a placeholder-free reflection). A rejected job isn't closed: fix the findings in a new or re-opened job, then reflect on that verdict too.

## Promoting lessons

`docs/modpack-parity-spec/LESSONS.md` has a generated section listing finding categories across jobs. A category seen in two or more jobs enters the promotion queue and must become a validator check, CLI behaviour or a skill/agent edit, made in `scripts/modpipe/` or `.agents/`, followed by `pnpm agents:sync`. "Be more careful" is not a promotion.

# Modpack porting jobs

Each folder here is one bounded porting job, named `YYYYMMDD-<slug>`. Jobs are created and moved through their lifecycle by `pnpm modpipe`; agents write only the Markdown judgment files. Folders starting with `_` are ignored by the tooling.

Templates for `handoff.md`, `review.md` and `reflection.md` live in [`scripts/modpipe/templates/`](../../../scripts/modpipe/templates/). Lessons across jobs are collected in [`../LESSONS.md`](../LESSONS.md).

## Files in a job folder

| File | Written by | Purpose |
|---|---|---|
| `job.json` | `modpipe job new` | Frozen selection (paths, sha256, bytes), denominator, acceptance checks and digest, status |
| `waivers.json` | `modpipe waiver request/approve` | Worker requests; only the judge approves, never self-approved |
| `report.json` | `modpipe validate` / `build` | Worker's validation report and scorecard |
| `animation-dossier.json` | `modpipe dossier new/sync` (skeleton and detected facts), worker (judgment) | One entry per animated or behavior asset (GeckoLib animation and geo, MQO, Techne, `.cgmmeta`, MCHeli definitions, particles, Ponder): family, motion, parts, clips, state graph, events, evidence. Judgment is validated against the extracted bytes; `modpipe job handoff` refuses an incomplete one |
| `handoff.md` | worker | Filled-in handoff; `modpipe job handoff` refuses while `TODO(modpipe)` remains |
| `review-validate.json` | `modpipe review rerun` | Judge's independent re-validation |
| `review.md`, `review.json` | judge | Verdict, spot checks, findings; `modpipe review verify` checks them |
| `reflection.md` | worker, after the verdict | Root causes, missing checks, proposed improvements |
| `captures/capture.json` | `modpipe capture` / viewer | Capture hashes, poses, build digest. The PNGs beside it are gitignored because they render mod art with unresolved rights; regenerate them with `modpipe capture` |

Package bytes never live here. Extracted files and built packages go to the gitignored `.modpack-work/`.

## Lifecycle

```text
open -> extracted -> validated -> built -> in-review -> accepted | rejected -> closed
```

| Step | Who | Command |
|---|---|---|
| Create and freeze scope | worker | `pnpm modpipe job new --pack <pack> --container <path> --kinds <k,...> --slug <slug>` |
| Extract (hash-verified) | worker | `pnpm modpipe extract --job <id>` |
| Validate | worker | `pnpm modpipe validate --job <id>` |
| Build | worker | `pnpm modpipe build --job <id>` |
| Capture and verify visuals | worker | `pnpm modpipe capture --package <id@ver> --all --repeat 2 --verify` (dev server running) |
| Record animations (only when the batch has animated or behavior assets) | worker | `pnpm modpipe dossier new --job <id>`, fill every entry, `dossier check --job <id>` until clean |
| Hand off | worker | fill `handoff.md`, then `pnpm modpipe job handoff --job <id>` |
| Re-validate independently | judge | `pnpm modpipe review rerun --job <id>` |
| Record verdict | judge | write `review.md` + `review.json`, then `pnpm modpipe review verify --job <id>` |
| Reflect | worker | `pnpm modpipe reflect --job <id>`, fill `reflection.md`, re-run `reflect` |
| Close | worker | `pnpm modpipe job close --job <id>` |

## Rules that the tooling enforces

- The selection, denominator and acceptance checks are frozen at creation. Changing them needs a recorded scope change or acceptance change with a reason and approver; the `acceptance-integrity` check fails otherwise.
- Exact-tier checks must be at 100%. There are no soft passes; the only way past a failure is a judge-approved waiver for a specific check and subject.
- Unknown-tier items (for example Java-generated content) are always listed and never counted as passing.
- `build --distributable` is refused while rights are `unresolved` or `restricted`.
- `job close` needs an accepting review and a reflection with no `TODO(modpipe)` placeholders.
- Checks added after a job was created (`since` in the check module) are neither frozen into that job's acceptance block nor run for it, so closed jobs never fail retroactively. New jobs freeze every check that existed when they were created.
- `format-wellformed` (exact) rejects truncated or mislabelled particles, GeckoLib files, `.cgmmeta`, MCHeli definitions, MQO and Techne models, Ponder schematics and shaders.
- `animation-dossier` (unknown tier) lists every animated or behavior asset and the state of its dossier entry. Nothing in it ever counts as passing: a recorded entry still says runtime motion is unverified, and a `not-applicable` entry says the judge must confirm it. Counting every asset as not-applicable to shrink the list is a defect the judge looks for.
- `java-generated-content` (unknown tier) lists each model, renderer and animation class by name, plus one item for registrations and behavior. For loose-folder jobs of definition files (MCHeli) it lists the definitions as interpreted by code outside the container.

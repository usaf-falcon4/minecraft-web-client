# Modpack porting jobs

Each folder here is one bounded porting job, named `YYYYMMDD-<slug>`. Jobs are created and moved through their lifecycle by `pnpm modpipe`; agents write only the Markdown judgment files. Folders starting with `_` are ignored by the tooling.

Templates for `handoff.md`, `review.md` and `reflection.md` live in [`scripts/modpipe/templates/`](../../../scripts/modpipe/templates/). Lessons across jobs are collected in [`../LESSONS.md`](../LESSONS.md).

## Files in a job folder

| File | Written by | Purpose |
|---|---|---|
| `job.json` | `modpipe job new` | Frozen selection (paths, sha256, bytes), denominator, acceptance checks and digest, status |
| `waivers.json` | `modpipe waiver request/approve` | Worker requests; only the judge approves, never self-approved |
| `report.json` | `modpipe validate` / `build` | Worker's validation report and scorecard |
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

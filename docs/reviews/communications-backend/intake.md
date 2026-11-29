# Communications backend milestone review intake

- Project: minecraft-web-client
- Repository/worktree: `C:/Users/parke/Documents/github/minecraft-web-client/.worktrees/communications-backend`
- Milestone: communications-backend; standalone backend for persistent guest/team/private chat/base state and authorized LiveKit room access.
- Implementer: Codex; task branch `codex/task/communications-backend`, milestone branch `codex/feature/communications`, project base `main` at `dd6a1bf8`.
- Tasks: durable domain/storage; HTTP/WebSocket/media contract; independent Claude reconciliation. Implementation code SHA supplied in the review request after this intake is committed.
- Scope: `.gitignore`, package scripts, `services/comms/`, approved design and implementation plan. No game/UI/renderer changes.
- Design: `docs/superpowers/specs/2026-11-28-communications-backend-design.md`.
- Plan: `docs/superpowers/plans/2026-11-28-communications-backend.md`.

## Existing scoped evidence

- `node --import tsx --test services/comms/domain.test.ts services/comms/media.test.ts services/comms/server.test.ts`: 17/17 pass.
- `node ../../node_modules/typescript/bin/tsc -p services/comms/tsconfig.json`: pass.
- `node ../../node_modules/eslint/bin/eslint.js services/comms --ext .ts,.cjs --fix --max-warnings 0`: pass, zero warnings.
- `git diff --check`: pass.
- Watched initial tests fail before implementation. Added stale-credential race and transient Windows atomic-rename regressions, watched each fail, fixed and reran all scoped tests.
- Baseline: no changes to app code. Existing root ESLint configuration excludes service files; a local parser-project override points to the service tsconfig without weakening inherited rules. No full-repo suite requested or run.

## Review requirements

Read the complete diff/new service, including trust boundaries and error paths. Check correctness, security, contracts, durable data, performance/limits, design fit and tests. UI/a11y is absent. Pay special attention to session replacement races, private base visibility, in-memory rollback on disk failure, retired media generations, unauthenticated/slow sockets, graceful shutdown and startup/corrupt-data handling.

Record specific findings with blocker/major/minor/note severity, exact location, impact, and a reproducible test or concrete fix. Do not rewrite the worker's output. Request changes if needed; do not infer acceptance from passing tests. Reconciliation must name each agreed/declined finding and include an explicit Claude verdict and Signed-off-by line for the exact resulting code SHA. This is an AI review attestation, not a human or cryptographic signature.

## Limits that must remain explicit

- No running LiveKit deployment tested; media tests verify the documented JWT/Twirp HTTP contract against an independent local API endpoint.
- No isolated browser media client or overlay implemented. Quality settings are instructions to a future client, not measured or enforced media behavior.
- Separate backend process does not guarantee browser/client process isolation or zero shared CPU/GPU/network contention.
- Windows snapshot replacement can transiently fail; bounded retry preserves atomic rename and rollback semantics. Windows ACLs remain the operator's responsibility.
- Public anonymous enrollment needs operator abuse controls before broad deployment; guest names are not Minecraft identity proof.
- If LiveKit cannot be reached, backend access is revoked but old media can persist until cleanup. New media grants fail closed while cleanup is pending.
- Single-writer, bounded JSON storage; stale locks after hard crashes require deliberate operator recovery.

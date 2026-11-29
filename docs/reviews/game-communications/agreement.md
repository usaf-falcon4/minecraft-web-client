# Game communications: Codex / Claude design agreement

**Scope:** architecture, researched specification and implementation plan only. No implementation, prototype, deployment, measured performance result or user implementation approval is signed here.

The user requested discussion without code writing, followed by a fully thought-out Superpowers spec and plan. Product-code work was stopped; the documentation branch excludes the earlier code draft.

## Documents

- [Specification](../../superpowers/specs/2026-11-28-game-communications-design.md)
- [Implementation plan](../../superpowers/plans/2026-11-28-game-communications.md)
- [Research/source ledger](../../communications/RESEARCH.md)
- [Initial Claude discussion](claude-initial-discussion.md)

## Reconciliation of initial findings

| Claude item | Codex disposition | Resolution in written design / plan |
|---|---|---|
| C1: define off-thread and unsupported-platform behavior | Accepted | Spec §5: communication surface owns media/UI; game is a bounded adapter. Off-game-thread is mandatory, OS process preferred and reported. Unsupported environments receive no silent game-thread fallback. Universal OS-process support remains an explicit product scope decision |
| C2: test isolation before freezing contracts | Accepted | M0 feasibility gate before bridge/media contract freeze; backend may start alongside it after separate authorization |
| C3: migrate existing proximity voice | Accepted | Spec §10 and Task 3.2 explicitly replace current game-page media/audio ownership and preserve its existing features |
| C4: two contracts and PTT lease | Accepted | Spec §15, Tasks 0.2/3.1/3.3: backend/surface and game/surface contracts; sender/nonce validation; receiver-timed 750 ms PTT lease and fresh-press recovery |
| C5: revise revocation and new-room availability | Accepted with provider validation | Spec §13: durable membership/epoch/outbox transaction; explicitly created replacement rooms can admit authorized members while old cleanup is pending; no global admission block. Disable self-hosted auto-create; managed equivalent must be demonstrated. Five-second control renewal/ten-second deadline; old-media outage limits explicit |
| C6: world scope and guest limits | Accepted | Spec §§7/14: community + server/world/dimension; guest versus server-verified assurance; owner/device recovery, enrollment controls and guest ban-evasion caveat |
| C7: directional adaptive policy and room bounds | Accepted | Spec §§10/12, M5: at most two voice rooms, one transmit destination, video in one room; separate uplink/downlink/CPU responses; warm small-team audio; bounded layers and hysteresis; no custom congestion-control replacement |
| C8: secure-LAN evidence | Accepted | Spec §§17–18 and Task 6.1 require two actual devices with internet disconnected and browser-trusted secure context; localhost alone does not pass |
| Extra named channels deferred in initial summary review | Refined for full user scope | M1 starts with General; M4 implements named channels. Custom roles and per-channel secret ACLs stay deferred. This preserves the user's requested channel controls without expanding the first backend slice |
| Native companion | Deferred conditionally | Not required by current off-thread priority; reconsider only if browser evidence cannot meet a user-required OS-process guarantee |
| Backend storage | Refined | Transactional SQLite preferred, pinned runtime/API or vetted adapter chosen at Task 0.2; no adoption of the unapproved JSON prototype |

## Review status

**Verdict: accept for documentation merge only.** Claude's initial summary acceptance was followed by two written-document rejections and a final acceptance. The corrections and actual review responses are preserved; no rejection has been represented as a pass.

- [First written review: F1–F7](claude-written-review-1.md)
- [Second written review: B1–B3](claude-written-review-2.md)
- [Final signed acceptance](claude-final-signoff.md)

F1–F7 were resolved through explicit context issuance/assurance, provider inventory and optional verified integration, tested topology admission, lower-trust game controls, press/challenge PTT, per-session media identities and full rights revocation, destination-change safety, missing task ownership, runtime/harness prerequisites and dependency ordering. B1–B3 corrected M2 task/gate sequencing, challenge direction/cadence and unbound entity discovery. The final reviewer found no material blocker.

## Binding execution clarifications

These reconcile the final review's non-blocking notes without changing the signed specification/plan files:

1. Task 2.2's pairing/relay portion depends on Task 0.1's surface decision and Task 0.2b's contracts. Other backend/domain work may proceed under its stated independent prerequisites after implementation authorization.
2. Task 2.4 extends the context registry created in Task 2.0; it does not rebuild or replace it.
3. Task 0.2b includes a challenge field in PTT press/renew payloads. Release requires no fresh challenge and must always be able to close the current press.
4. Remote proximity observation candidates are player entities only. Test crowding by unbound players and protect the usefulness of confirmed peer observations within the bounded policy; do not let mobs occupy those slots.

These clarifications form part of the planning handoff. No product implementation or experiment has been approved or completed through this agreement.

## Reviewed document identity

SHA-256 digests, independently recomputed locally by Codex after Claude's acceptance:

| Document | SHA-256 |
|---|---|
| Specification | `E1B29115855C73CCA0709F82E8CB5F9CA1A40A81472BA2EA2EED93D5C6835024` |
| Plan | `4ECB61894682BCB1E2E5BEF5C26FD14E4A5BB76C02F1E94D90018715259ED5EE` |

Claude reviewed supplied Markdown text without tools or independent source retrieval. Codex performed the linked primary-source research, local source inspection and document/link/scope checks. Hashes identify documents; the signatures below are typed AI review attestations, not human or cryptographic signatures.

Git normalizes line endings on commit. The reviewed input-byte hashes above therefore differ from the canonical committed blobs below; Codex verified their text is identical after BOM/CRLF normalization, with no substantive edits after signature:

- Specification committed blob SHA-256: `2bc620f4c96205ad702306b124c4c5239de53cb3bd3e1a12a999773340ad5ad0`.
- Plan committed blob SHA-256: `eec7f33416c81d0b08221ce29c0fb3a8aab9b6c790990d2f31aa8aa33adb2cef`.

## Signed agreement

**Signed-off-by: Claude Code Sonnet 5.5 (`claude-sonnet-5-5`) — specification and plan only; documentation merge accepted; no implementation approval.** Exact original attestation appears in the final sign-off linked above.

**Signed-off-by: Codex (OpenAI) — specification, plan and the reconciled execution clarifications accepted for documentation-only merge; no implementation approval.**

Date: 2026-11-28, America/Los_Angeles.

## Milestone gate

- Milestone: game-communications design/specification/plan.
- Independent reviewer: Claude Code Sonnet 5.5, fresh architecture/builder-check contexts.
- Adversarial design review: pass after reconciliation; material findings resolved.
- Changed scope: Markdown research, specification, plan and review records only.
- Checks: local Markdown links/fences/whitespace, exact signed hashes, Git whitespace and Markdown-only scope checks. No product tests or media experiments are claimed.
- Source/performance/browser/provider/LAN experiments remain explicit future implementation gates, not waived acceptance criteria.
- Consensus: accept; ready for the user-authorized documentation merge into `main`.
- The earlier backend prototype remains on its separate branch and is excluded from this merge.

## Subsequent project-order navigation

The later project-order documentation adds marked navigation wrappers above and below the specification and plan. Their original bodies remain byte-for-byte unchanged between the wrappers. The reviewed-body hashes above still identify those bodies; the historical Claude/Codex signatures do not claim review of the later roadmap/navigation instructions. This addition does not authorize implementation or change any communication acceptance requirement.

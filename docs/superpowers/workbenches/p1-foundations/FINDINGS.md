# Finding ledger: P1 Foundations

Columns: ID, severity, reproduction, owner, resolution SHA, regression evidence, reviewer disposition.
Reviewer: fresh read-only general-purpose subagent (not the implementer), given the diffs and plan requirements, not conclusions. Review hand-back recorded 2026-11-29.

| ID | Severity | Reproduction / source | Owner | Resolution SHA | Regression evidence | Reviewer disposition |
|---|---|---|---|---|---|---|
| P1-R1-001 | minor | Tab or newline in a path made the manifest ambiguous (two different packets could share a digest) | reference | `1bfd350d` | source-packet test "normalizes backslashes and rejects ... control-character segments" | Fixed: control characters rejected as invalid-path |
| P1-R1-002 | minor | Path `__proto__` was dropped from `files` but still hashed | reference | `1bfd350d` | source-packet test "keeps a __proto__ path..." | Fixed: own-property construction |
| P1-R1-003 | minor | Case-only path variants (`A.json`/`a.json`) both accepted on case-insensitive filesystems | reference | not fixed (accepted limitation) | documented in commit `1bfd350d` and to be noted in `parity/reference/schema.md` | Accepted: source packets read case-sensitive archive paths; not a P1 requirement |
| P1-F1-001 | major | An ID could be registered over an existing alias; resolve then hid the new content | authority | `4643e7d8` | content-registry test "rejects an ID that collides with an existing alias" | Fixed |
| P1-F1-002 | major | An alias into another owner's content silently rebound when that ID was re-registered | authority | `4643e7d8` | content-registry test "an alias into another owner's content is removed, not rebound" | Fixed: dangling aliases swept on release |
| P1-F1-003 | minor | Releasing one registration by owner string removed a second registration by the same owner | authority | `4643e7d8` | content-registry test "two registrations by one owner..." | Fixed: per-registration token |
| P1-REV-001 | process | Reviewer found test gaps: R1 reader-spy test passes on any correct implementation | reference | not changed | none | Accepted as a weak check; the purpose (no writes) is covered by the injected reader only. Revisit when R2 adds a real writer boundary |

| P1-F2-001 | major | Initial stack counts and transfer counts accepted NaN/Infinity; sufficiency check passed NaN | authority | `10517181` | container-transactions tests for NaN/Infinity and initial stack | Fixed (subagent + Codex) |
| P1-F2-002 | major | Idempotency keyed by action ID alone; a different actor or payload under the same ID returned the original result | authority | `10517181` | test "reusing an action ID with different content is a conflict" | Fixed: fingerprint and idempotency-conflict (subagent + Codex) |
| P1-F2-003 | major | Merges across same-ID stacks with different payloads silently overwrote destination data (Codex) | authority | `10517181` | test "rejects insufficient source ... merges across different items or payloads" | Fixed (Codex) |
| P1-F2-004 | minor | Payload buffers shared with callers, read output and stored results | authority | `10517181` | test "returned results and read snapshots are copies..." | Fixed (subagent + Codex) |
| P1-F2-005 | minor | Authorization fail-open by default; maxStack not validated | authority | `10517181` | test "denies by default..." | Fixed |
| P1-F2-006 | minor | Test gaps: slot-mismatch, insufficient, invalid-slot and replay of rejections were untested | authority | `10517181` | added cases in container-transactions.test.ts | Fixed |
| P1-F2-007 | process | Codex audit flagged stale plan text (research-only, F2 status, Cypress references). Verified: the repo has no cypress/ directory and has playwright.config.ts | docs | docs commit (see git log) | plan status blocks and Playwright paths | Fixed in plans; the Codex Cypress claim was correct |
| P1-F2-008 | major | Replays shared nested event payloads with the caller (Codex final-fix review of 10517181) | authority | this fix commit | test "nested event payloads in a result cannot rewrite a replay" | Fixed: structuredClone on record and return |
| P1-F2-009 | minor | Fingerprint depended on property order, so equivalent retries returned idempotency-conflict (Codex) | authority | this fix commit | test "equivalent payloads with different key order..." | Fixed: canonical sorted-key fingerprint |
| P1-F2-010 | major | An unfingerprintable (cyclic) payload threw after committing the transfer, leaving the ID unrecorded (Codex) | authority | this fix commit | test "a payload that cannot be fingerprinted..." | Fixed: fingerprint before any mutation; reject as invalid-payload |
| P1-F3-001 | blocker | A generation id could be reused, so a write overwrote the visible generation (independent review of e40c81dd) | worlds | 3acf4e29 | test: generation id already with files is refused and does not overwrite | Fixed: generation-exists guard |
| P1-F3-002 | major | The lease could not move; a fixed epoch string could publish forever (review) | worlds | 3acf4e29 | stale-writer test now uses takeover | Fixed: disk takeover; old epoch rejected |
| P1-F3-003 | major | Publish failure was not injected (review) | worlds | 3acf4e29 | test: publish fails before pointer, prior generation visible | Fixed: failPublishAt |
| P1-F3-004 | minor | Pointer read errors were reported as no checkpoint (review) | worlds | 3acf4e29 | test: non-missing read error surfaces | Fixed |
| P1-F3-005 | minor | Flush after publish could fail after the pointer was committed (review) | worlds | 3acf4e29 | none needed | Fixed: removed |
| P1-F4-001 | major | Source digest was caller-reported, not computed from bytes (review of aa1e3279) | worlds | a4b9fbab | test: source changed after decision is refused | Fixed: content digest, rechecked |
| P1-F4-002 | major | Direct mode wrote raw files with a hard-coded committed:true and no manifest or pointer (review) | worlds | a4b9fbab | prepareWorld commits through commitCheckpoint | Fixed |
| P1-F4-003 | major | Original-untouched assertions were vacuous (review) | worlds | a4b9fbab | test: nothing written under the source path | Fixed |
| P1-F4-004 | minor | Hidden copy path reused a partial directory; parentOf mangles non-file sources (review) | worlds | a4b9fbab | random generation per prepare avoids reuse | Partly fixed: zip:// parent path still not canonical; open item |
| P1-F3F4-REV | process | Review and test runs were on different trees: the F4 branch held committed F3 without the F3 fixes | worlds | 6aceb4b2 | merged feature into F4; 15 world tests then pass | Resolved; lesson: verify tree SHA before running tests |
Lint findings fixed during R1/F1 (not reviewer findings): `@stylistic/space-before-function-paren`, `unicorn/prefer-string-replace-all`, `unicorn/no-array-for-each`, `no-await-in-loop`, `unicorn/better-regex`, `@typescript-eslint/array-type`, `no-floating-promises` in test, `no-control-regex`, `unicorn/prefer-code-point`.

# Verdict: REJECT

Three small but material problems remain. No sign-off is issued.

**Review limits:** I used only the pasted text and ran no tools. My earlier F1–F7 rejection isn't in this session, so I checked your summary of the corrections and looked for new contradictions. I can't certify closure finding by finding. I didn't compute the hashes, verify the cited sources or review `agreement.md`.

## Builder check

| Claimed correction | Result |
|---|---|
| User-asserted context, optional verified provider | Present (§7.3, A07, Task 6.2); task ordering fails (B1) |
| Legacy token inventory, no-secret bridge | Present and consistent |
| Tested topology allowlist, no legacy fallback | Present and consistent |
| Lower-trust game allowlist, surface confirmations | Present and consistent |
| Press IDs, receiver challenge, fail-closed PTT | Behavior present; bridge contract incomplete (B2) |
| Media identities, one media device, rights rotation, destination changes, room recreation | Present and consistent |
| Channel, pairing and moderation ownership | Assigned; moderation and context sequencing fails (B1) |
| 0.2a/0.2b, harness, runtime decisions | Present; minor cleanup below |
| Proximity entity bindings | Contradictory (B3) |

## Required changes

**B1. Task 2.4 falls outside the gate it must pass.**
- Task 2.3 ends by running the M2 test union and milestone gate. Task 2.4 comes afterwards, under the M3 heading, yet says it belongs in that M2 gate. Only one gate is allowed per milestone.
- Task 2.1 consumes game contexts, but the context registry (`contexts.ts`) is built in 2.4.
- Task 2.3 tests force-mute and community suspension, which 2.4 creates. Task 2.4 in turn consumes 2.3's media generations.

**Fix:**
- Move context registration into a task before 2.1.
- Keep moderation and proximity bindings in 2.4, under the M2 heading.
- Have 2.3 test the generic revocation mechanism, and move the force-mute and suspension tests to 2.4.
- Move the M2 union and gate to the end of 2.4.
- Add contexts and moderation to the M2 deliverable in the milestone table.

**B2. The PTT challenge has no contract message.**
§10 and Task 3.3 require every press and renewal to echo a challenge no older than 250 ms. The §15.1 table has no Surface → game message that delivers one, and no issue cadence.

**Fix:**
- Add a `ptt.challenge` row, sent only while armed, bound to the bridge session, latest-value-only and never durably queued.
- Set a provisional cadence that leaves room for transit within 250 ms (for example, every 100 ms or less).
- State that any issued challenge within the age limit is acceptable, so a newer one still in flight doesn't invalidate a press.
- Include the message in the 0.2b contracts and Task 3.3 tests.

**B3. Guest proximity binding cannot start.**
§10 says the game sends remote entity *observations*, and guests then confirm an entity-to-peer association in the surface. §15.1 allows only "≤32 **bound** remote entities". An unbound entity could therefore never reach the surface to be bound, and bindings are delivered to the surface, not the game.

**Fix:** change the row to "≤32 remote entity observations, bound or unbound". Define how they are selected when more than 32 are available. Unbound entities remain not spatially audible.

## Minor wording fixes (same pass)

- **Named channels:** §8 says M4 adds them, but Task 1.3 builds the backend commands in M1. Say "M1 backend commands, M4 UI".
- **Legacy compatibility timing:** §5.2 requires M0 to surface the change "before implementation is approved", but M0 itself needs implementation authorization. Say "before M3 implementation".
- **Legacy disable scope:** Task 3.2 says "in the migrated feature path". Match §5.2 and Task 3.1: everywhere once unified mode is enabled.
- **Proximity wording:** Task 3.2's "proximity range is authorized independently of attenuation" should say that cohort access is authorized, while guest range filtering is presentation only.
- **Task 0.2 inputs:** mark the "Consumes: Task 0.1 decision" line as applying to 0.2b only.

Apply these edits and send the new SHA256 hashes. If nothing else material changes, B1–B3 are the only items blocking acceptance.

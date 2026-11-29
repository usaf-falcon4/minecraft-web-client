# Agent society plan self-review

Date: November 28, 2026. Spec: [2026-11-28-agent-society-design.md](../specs/2026-11-28-agent-society-design.md).

Updated after independent adversarial review (Codex CLI usage-limited; Cursor judge substituted). Round-1 verdict was `revise`; fixes applied below.

## Placeholder scan

- M1 scenario, catalog contract, checklist, and durability projection are frozen in refs.
- Builder calls remain for persistence layout, package paths, localhost bind, MCP SDK vetting.
- M2 village deferred as non-denominator.

## Internal consistency

- Approach 1 matches U3/U4/U8/U9.
- Waivers prohibited for M1 (stronger than original “waiver allowed” wording).
- `set_modes` excluded from M1 functional denominator.
- Human registration is an explicit host/CLI operation and acceptance precondition.
- Durability hashes use projection excluding volatile fields.

## Scope check

- Five subsystem plans + frozen refs; implementation unauthorized.

## Ambiguity check

- Parity = independent MCP vs CLI transport comparison on contract fields.
- Plan→world = every frozen task must be `done` with typed worldEvidence queries.
- “Active group” language removed; groups have no status field.

## Residual risks (not soft-passed)

1. Flying-squid browser coupling may need more seams than planned.
2. MCP SDK may be rejected at vetting — would require new contract version if CLI-only interim is chosen.
3. In-process Mineflayer vs CustomChannelClient patterns must be proven in host tests.

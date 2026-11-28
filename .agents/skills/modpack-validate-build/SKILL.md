---
name: modpack-validate-build
description: Validate an extracted modpipe job against strict exact/conformant/unknown criteria, handle failures and waivers correctly, and build a deterministic web package. Use after extracting a modpack job, when a modpipe validate or build fails, or when deciding whether a failure can be waived.
---

# Validate and build a modpack package

## Validate

```bash
pnpm modpipe validate --job <id>
```

Writes `docs/modpack-parity-spec/jobs/<id>/report.json` and prints one line per check: status, tier, id, passed/denominator. The run exits non-zero if any blocking check fails.

### Tiers

| Tier | Meaning | Blocks? |
|---|---|---|
| exact | Byte- or structure-level facts (hashes, counts, references, identity, metadata, provenance, layout, determinism, acceptance integrity). Must be 100%. | Yes |
| conformant | Measured against a reference within a frozen tolerance (for example visual parity). A declared conformant check with no implementation fails. | Yes |
| unknown | Not provable from static files yet (Java-generated content). Always listed, never counted as passing. | No |

There are no soft passes. A check at 99% has failed.

### When a check fails

Read the failure subject and message, then fix the cause through the tool:

- **"not in this batch; widen the selection"**: the reference exists in the JAR but outside your scope. Create a new job with a wider `--include`; don't patch the frozen job.
- **"does not exist anywhere in the pack ledger"**: a genuinely broken reference in the mod itself. Record it in the handoff as a known gap. If the judge agrees it is a source defect, they may approve a waiver for that subject.
- **import-digest / provenance mismatch**: the extract differs from the frozen selection. Re-run `extract`; if it persists, stop and report.
- **acceptance-integrity**: the acceptance checks or tolerances changed without a recorded, approved change. Revert. Never relax a tolerance to make something pass.
- **Vacuous passes (0/0)**: say so in the handoff. A check that had nothing to check proves nothing.

### Waivers

```bash
pnpm modpipe waiver request --job <id> --check <checkId> --subject "<subject>" --reason "<why this is a source defect or out of scope>" --by <worker>
```

Only the judge approves (`waiver approve`), and self-approval is refused. A waiver covers one check and one subject. It is never a way past a bug in our own tooling.

## Build

```bash
pnpm modpipe build --job <id>
```

Re-validates first and refuses on any blocking failure. Writes `.modpack-work/packages/<package-id>@<version>/` (files at their source paths, `manifest.json`, `build.json` with a `buildDigest`). Builds are deterministic: building twice must print the same `buildDigest`. Record it in the handoff.

`--distributable` is refused while rights are `unresolved` or `restricted`; don't try to change rights to get past it.

Next: the `modpack-asset-viewer` skill, for visual inspection and captures.

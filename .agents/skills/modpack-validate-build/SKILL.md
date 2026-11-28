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
| unknown | Not provable from static files yet (Java-generated content, runtime animation and behavior). Always listed, never counted as passing. | No |

Unknown-tier checks you will see: `java-generated-content` (each model, renderer and animation class named in the container, plus registrations and behavior; definition files interpreted by another container) and `animation-dossier` (each animated or behavior asset with the state of its dossier entry).

There are no soft passes. A check at 99% has failed.

### When a check fails

Read the failure subject and message, then fix the cause through the tool:

- **"not in this batch; widen the selection"**: the reference exists in the JAR but outside your scope. Create a new job with a wider `--include`; don't patch the frozen job.
- **"does not exist anywhere in the pack ledger"**: a genuinely broken reference in the mod itself. Record it in the handoff as a known gap. If the judge agrees it is a source defect, they may approve a waiver for that subject.
- **import-digest / provenance mismatch**: the extract differs from the frozen selection. Re-run `extract`; if it persists, stop and report.
- **acceptance-integrity**: the acceptance checks or tolerances changed without a recorded, approved change. Revert. Never relax a tolerance to make something pass.
- **asset-metadata**: `.mcmeta` sidecars are classified by content. Animation sidecars are checked against the pack's frame rules (1.19.2: `width`/`height` or the square default; 1.7.10: width-sized squares stacked vertically). Behaviour sidecars (`fusion`, `glowsections`, `colors`, `liminals`, `void_worm`) pass but need runtime code, so list them in the handoff. An unknown top-level key fails: it is either a new format to classify (tooling gap) or a typo.
- **format-wellformed**: particles, GeckoLib animations and geometry, `.cgmmeta`, MCHeli definitions, MQO and Techne models, Ponder schematics and shaders are structurally valid. A failure means a truncated or mislabelled file, or a syntax the check does not know yet; report the latter as a tooling gap with the line.
- **Vacuous passes (0/0)**: say so in the handoff. A check that had nothing to check proves nothing.

### Animation dossier

Batches with animation, geo, MQO, Techne, `.cgmmeta`, definition, particle or Ponder assets need `animation-dossier.json`:

```bash
pnpm modpipe dossier new --job <id>      # todo skeleton; tool fills `detected` (parts, clips) from the extracted files
pnpm modpipe dossier check --job <id>    # lists what is missing or contradicts the files
pnpm modpipe dossier sync --job <id>     # after a scope change: adds new assets, refreshes `detected`, keeps your entries
```

You fill the judgment fields for each entry: `family`, `motion` (`animated`, `static` or `code-driven`), `parts` (moving parts, among those the file declares), `clips`, the `states` graph (trigger, clip, next), `events` (sound, particle, damage) and `evidence` (JAR path, Java class, capture, docs). Set `status` to `recorded`, or to `not-applicable` with a real reason (10+ characters; the judge confirms it). The validator rejects parts or clips the file does not declare, unknown state references, `code-driven` without `java-class` evidence, and edited `detected` facts. `job handoff` refuses an incomplete dossier. Even a complete dossier leaves the `animation-dossier` items in the unknown tier, because static files cannot show runtime timing or triggers. Do not edit `detected`; rerun `dossier sync`.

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

# Handoff: {{jobId}}

Worker: TODO(modpipe) agent/model name
Requirement IDs: {{requirementIds}}
Source: `{{container}}` ({{pack}}), container sha256 `{{containerSha256}}`
Selection: {{denominator}} entries, kinds {{kinds}}, include {{include}}

## Changed files
TODO(modpipe) list job folder files and the package path under `.modpack-work/packages/`.

## Covered IDs
TODO(modpipe) canonical IDs covered (or "see manifest.json, N assets").

## Decisions and assumptions
TODO(modpipe) precedence decisions, waivers requested, anything inferred rather than observed.

## Checks run
TODO(modpipe) `pnpm modpipe validate --job {{jobId}}` result, build digest, determinism.

## Evidence
TODO(modpipe) report.json; `pnpm modpipe capture --package <id@ver> --all --repeat 2 --verify` result (captures/capture.json hashes, texel parity); viewer URLs inspected.

## Animation dossier
TODO(modpipe) `pnpm modpipe dossier check --job {{jobId}}` result, or "no animated or behavior assets in this batch".

## Known gaps
TODO(modpipe) unknown-tier items, out-of-batch references, anything the judge should look at first.

## Proposed next step
TODO(modpipe)

# Modpack tools

Run commands from the repository root. Install the project's dependencies before using modpipe.

- `pnpm modpipe --help` lists the asset inspection, extraction, validation, build and review commands.
- `pnpm test-modpipe` runs the modpipe tests.
- `python scripts/modpipe/verify-plan.py <dispatch.json> --mapping <program-map.json>` checks task IDs, dependency cycles and task mappings. The mapping is optional. It checks the supplied records, so compare them with the original requirements before claiming complete coverage.
- The [reference capture tools](../../docs/modpack-parity-spec/reference-capture) contain version-specific Forge observers and instructions. The [handoff](../../docs/modpack-parity-spec/REFERENCE_CAPTURE_HANDOFF.md) describes the evidence and open work.
- The `.agents/skills/modpack-*` skills describe the bounded asset workflow and independent review.

Generated jobs and disposable worlds belong in the configured working directories. Keep source inventories, reusable tools, reviewed evidence and plans in the repository.

### Read-only vanilla or archive source inventory

`pnpm modpipe source-inventory --jar <path-to-jar> --subject wolf` emits JSON to stdout with the archive SHA-256 and matching entry names and hashes. It writes or extracts no assets. Matching is case-insensitive and limited to a simple name. This is a discovery aid, not a complete object dependency graph: obfuscated Java, shared resources, generated models, animation, game state and events remain unknown. Follow normal frozen modpipe jobs for extracting pinned mod content; retain restricted evidence in ignored locations.

Nested archives are not searched. A `.jar` or `.zip` entry is recognised by either of its names, the local header name or the central directory name, so one that differs between them is still listed; every one found is listed with its hash under `unsearchedNestedArchives`, so zero matches does not mean the subject is absent while that list has entries.

Every entry is decompressed and checked against its stored size and CRC32, including entries that do not match. The command fails with a non-zero exit code if any check fails, an entry cannot be decompressed, or the central directory holds a different number of records than it declares. ZIP64 archives are supported, as are archives past 65535 entries whose 16-bit record count wrapped.

`anomalies` lists records that need attention before extraction, under the names stored in the archive (`paths`) with the name JSZip-based extraction would give them (`resolvedName`):

| `kind` | Meaning |
|---|---|
| `duplicate-name` | Several records have the same name; extraction keeps only one |
| `colliding-name` | Different names resolve to the same name; extraction keeps only one |
| `unsafe-name` | The name is rewritten on extraction, for example `../` or `./` segments |
| `directory-with-data` | A record flagged as a directory carries data, which extraction drops; it is still matched and hashed here |
| `name-mismatch` | The central directory and the local header name the record differently, so tools disagree about it. The subject is matched against both names; `paths` holds both. An empty entry that the local header flags as a directory is still matched when the central name does not end in `/` |

Names that differ only by letter case are not reported here.

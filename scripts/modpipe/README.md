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

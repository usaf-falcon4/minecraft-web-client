---
name: scenario-authoring
description: Author shared mcref/web-twin scenario.json files with world setup, actions, recorders and frozen compare tolerances. Use when defining a new reference capture, parity twin, or held-out scoring contract.
---

# Scenario authoring

Schema: `scripts/geckolib-capture/scenario.schema.json`. Example: `scenario.example.json`. Legacy GeckoLib queues (`queue.example.json`) remain valid.

## Required fields

- `steps[].id`, `steps[].recordTicks`
- Freeze `compare.heldOutFraction` and `compare.maxAbsError` when the scenario is created — never relax them to pass
- `record` kinds: `geckolib-bones`, `entity-motion`, `sound-events`, `block-digest`, `screenshot`

## Checklist

1. Name a disposable world (`capture-world`) with seed and flat/cheats as needed.
2. Keep batches homogeneous (one family of clips or one behavior).
3. Record only what the probe can sample; mark Java-generated behavior as unknown-tier evidence, not a soft pass.
4. Point both `mcref run` and the Playwright twin (`scripts/parity/webScenarioRunner.ts`) at the same file.

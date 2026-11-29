# Graphics, animation and weather project

This is the entry point for improving the Minecraft web client's appearance and reproducing the motion and environment of version-matched Minecraft and modpack content. The goal is an optional enhanced experience with understandable quality controls, while preserving the classic appearance and treating desktop and mobile as equally important. A higher-resolution texture, bright lighting, a raster shadow or a viewer animation alone does not demonstrate ray tracing, HDR output or 1:1 game parity.

## Start here

1. [Graphics specification](spec.md): intent, requirements and proposed architecture. Its original status and baseline are historical; use this README and current code to determine what is actually delivered.
2. [Graphics implementation plan](implementation-plan.md) and [object workbench plan](object-workbench-plan.md): proposed tasks and dependencies. Revalidate unchecked work and source references before starting.
3. [Animation and weather research](../animation-weather-parity.md): source candidates, Blockbench investigation, reference fixtures and current evidence limits.
4. [Superpowers modpack design](../../superpowers/specs/2026-11-28-offline-modpack-extension-design.md) and [assets, animation and tester plan](../../superpowers/plans/2026-11-28-assets-animation-and-tester.md): related gameplay/parity work. These have their own scope and acceptance; do not treat the graphics proposal as a replacement for them.
5. [Demo guide](../demo.md), [graphics research](../README.md), and [session handoff](session-handoff.md): original experiments and historical evidence. Confirm links, commands, installed versions and server ports against the current checkout.
6. [Animation/weather milestone sign-off](../../superpowers/animation-weather-milestone-signoff.md): review of the source-inventory milestone, not approval of the full graphics project.

## Why this work is needed

Players want to compare real objects and scenes, switch enhanced graphics on and off, adjust quality and distance, inspect animations, and see the effect of lighting and improved materials. The current viewer and experiment provide a starting point, but source content, original motion, weather, physically based materials, a real game scene and device performance all need independent verification. Keep the original assets and classic rendering available; enhanced variants use separate `-hd` filenames where applicable.

## Evidence and current limits

- The comparison demo, catalog and limited entity preview exist. Catalog membership does not imply the model, texture, animation or game behavior is complete. Player animations and some procedural mob walking exist; full entity-state coverage is unproven.
- `pnpm modpipe source-inventory --jar "<client.jar>" --subject wolf` reports filename candidates and hashes, not full dependency closure or runtime behavior. The modpipe job workflow controls extraction of pinned modpack assets and records unknowns.
- Weather has state logic and renderer paths; a passing state test is not proof of live rain, snow, thunder, sound or biome parity.
- Prototype ray effects must be described by their actual implementation. Full-world path tracing, diffuse global illumination, HDR display output and physically based resource-pack support are not established by the existing demo.
- The research records observations at particular commits and dates, not evergreen performance, browser support or license guarantees. Do not treat a simulated mobile viewport as a physical-device benchmark.

## Branch and worktree rules

Follow [project workflow](../../../.agents/skills/project-workflow/SKILL.md) and [AGENTS.md](../../../AGENTS.md); those files govern if this guide becomes stale.

1. Start from an up-to-date project `main`. Create the milestone branch `codex/feature/graphics-<milestone>` in `<primary-repo>/.worktrees/graphics-<milestone>/`.
2. For each bounded task create `codex/task/graphics-<milestone>-<task>` in its own `<primary-repo>/.worktrees/graphics-<milestone>-<task>/`, based on the milestone branch. Never develop directly on `main`, in a global worktree, or in another person's checkout. Preserve unrelated work.
3. Run focused checks for each task; integrate finished tasks into the milestone branch. At milestone completion obtain the independent `milestone-bouncer` verdict `accept`, including changed-file lint/format and confidence-expanded tests, before merging into the project. A previous milestone's sign-off does not approve a new one.
4. Respect modpack provenance and rights in AGENTS.md: source installs read-only; mod bytes move through modpipe; restricted assets and captures remain ignored; worker and judge are separate. Vet and obtain approval for new third-party tools, frameworks or dependencies before adding them.

## Success criteria

These are project-level gates, not claims that current work has passed. Every milestone must freeze its own exact object/state denominator, device matrix, numerical budgets, comparison tolerances and evidence locations before testing; do not replace missing measurements with invented values.

- **Controls:** classic and enhanced modes switch reliably; settings are explained, validated, applied and restored; failure or unsupported features fall back clearly. Verify on desktop and mobile.
- **Appearance:** compare actual in-game and viewer scenes from matched cameras and settings, including movable sun, materials, shadows, transparent surfaces and texture resolution. Clearly identify raster effects, tracing technique, HDR rendering versus HDR display, and unchanged vanilla assets. Review actual images and record outstanding visual defects after each iteration.
- **Source and motion:** for every frozen object/state, record source version, hashes, rig and textures, animation inputs, transitions, events, sound/particles, and reference capture. Match predeclared pose, timing and visual tolerances in the actual runtime; label unsupported or Java-generated behavior unknown until proven. No silent procedural substitutes counted as parity.
- **Weather:** compare clear, rain and thunder plus snow/dry biomes, indoor cover, transitions, lightning, sound and gameplay against a matching Java version. Record any unsupported case explicitly.
- **Performance and accessibility:** measure frame-time percentiles, memory and device/renderer settings on representative physical desktop and mobile devices, using budgets agreed before comparison. Verify touch controls, readable UI and reduced-motion behavior; do not infer GPU performance from CPU timings.
- **Verification:** save reproducible commands, test output, raw visual/motion evidence and independent review findings. Scope automated tests to real risks, then expand at the milestone gate. No unverified or unknown item is a pass.

## Reevaluation and decision log

Reassess at each milestone and whenever the renderer, browser APIs, source/mod versions, licenses, resource-pack formats, target devices, quality goals or observed performance change. Record date, current commit, source/version and rights, evidence, alternatives, effect on prior decisions, owners, next action and review date. Preserve earlier findings as dated observations; mark superseded claims and link the replacement. If the change alters requirements or acceptance, update the specification and plan together and rerun the appropriate review before implementation. If evidence is missing, label it unknown and add a bounded investigation rather than claiming success.

Initial decisions and provenance are in [animation/weather research](../animation-weather-parity.md), [framework comparison](../frameworks-and-capabilities.md), [wolf HD trial](../wolf-hd-trial.md), and [handoff](session-handoff.md). The Blockbench MCP was not exposed in the earlier session; inspect its actual available operations before depending on it.

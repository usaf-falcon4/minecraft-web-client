---
name: ingame-slice
description: Take one accepted modpipe package object into a local world through bind, register, persist, toggle, and replay. Use when a closed texture or model batch should become placeable, or when a logic object needs a Java trace before it can register.
---

# In-game slice

Read `docs/modpack-parity-spec/INGAME_SLICE.md`. Do not read JAR bytes here. Modpipe still owns extraction. Start only from a package a judge has accepted.

## Steps

Run one function from `scripts/ingame/slice.ts` at a time. The next step reads the world the previous step wrote.

1. `bind` — subject file hashes must match the package.
2. `register` — one id. `needs-trace` for logic without a trace. Do not place that object.
3. `persist` — save and reload match.
4. `toggle` — feature off is inert, feature on restores the id.
5. `replay` — a second run from the package matches the first placed ids.

`pnpm test-ingame` runs the fixture ladder: copper-chest cube, chest-open sound, wide skin, spark effect, untraced iron chest (blocked), traced iron chest (fixture only, `fromJava: false`).

## Logic objects

Do not invent slot counts or reactions. Author a scenario, capture it with `reference-rig` on the Java client, set `trace.fromJava`, then replay. A fixture digest stays labeled fixture.

## Viewer

`?playable=1` on the asset viewer shows the ladder. Needs-trace cards do not draw.

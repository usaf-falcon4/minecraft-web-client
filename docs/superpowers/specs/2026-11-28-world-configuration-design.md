# World, entity and audio configuration design

> **START / PROJECT ORDER:** Entity/world/audio configuration; consume admitted profile and simulation/audio contracts. Consult `docs/superpowers/PROJECT-ORDER.md` on the project-order planning branch until integrated, and the [research index](../research/2026-11-28-seeded-living-worlds/README.md). Authorization remains research/planning and local documentation integration only; no product implementation or publication.

Date: 2026-11-28. Proposed design only; **no configuration implementation, gameplay configuration files or code are authorized in this task**. This extends the [seeded-world design](2026-11-28-seeded-living-worlds-design.md) with the user's requested per-entity space, frequency/spread/speed, home/town, HP, equipment, treasure, noise and biome music controls.

## Direction

Use one versioned, validated configuration model with separate sections for world generation, spawn policies, entity templates, habitat/settlement relationships, behavior, loot/equipment, animation/effects and audio. Reuse a template per species/archetype; store each living instance's current health, position, inventory, home reservation and timers in the save. A seed map and a running world consume the same world/profile identity, while presentation-only music settings have a separate hash.

Considered alternatives: a single giant per-biome file duplicates species and causes inconsistent behavior; arbitrary per-entity scripts are harder to validate, replay and run offline; typed declarative sections with registered behavior capabilities make unsupported settings visible. Recommend typed declarations plus a finite registry of implemented capabilities. This is the author's proposal, not a previously approved schema.

## Identity, inheritance and validation

Each document has schema version, stable namespaced ID, applicable profile/version, revision, provenance and explicit dependencies. Resolve in order: imported source-profile defaults → selected feature pack → world authoring overrides → explicit instance overrides. The immutable world descriptor freezes generation-affecting configuration and the initial simulation-config reference. Later admitted simulation changes use the separately persisted authoritative configuration epochs below; they never rewrite creation identity. Do not inherit values from whichever global pack happens to load next. Duplicates at the same priority, cycles, unknown IDs/fields, unresolved required refs and unsupported capabilities are errors with the exact setting path.

Only the world authority admits gameplay-affecting overrides: the local host for a local world or the actual server/host in multiplayer. Clients may change their personal presentation settings and playlists where supported; they cannot alter authoritative HP, spawn rate, inventory, territory, weather or AI by sending a local config file.

Fields specify type, units, permitted values/range, scope, default provenance, runtime support and when a change takes effect. Profile-specific defaults come from evidence; this spec invents no universal vanilla HP, speed, spawn cap or cooldown. Config units use blocks, seconds, ticks, health points and named angular conventions explicitly. Adapters convert only at defined boundaries. Numbers must be finite; counts are integers; min <= max. A disabled feature uses an explicit enabled flag, not an undocumented negative number.

Canonical runtime format is JSON. Existing YAML tooling may later support authoring and compile to canonical JSON, but YAML is optional and not a new browser dependency. No arbitrary JavaScript/Java/code execution is implied. New behavior types need an implemented, versioned capability and evidence cases; a config entry cannot implement missing AI by itself.

## Sections and fields

| Section | Required setting families | Ownership and interpretation |
|---|---|---|
| World/profile | Edition/version, generator/build, canonical seed, dimensions/borders, ordered packs, feature sets, simulation rules, difficulty/game rules | Immutable generation identity; existing saved chunks never change because a default changes |
| Terrain noise | Named router/density/biome-source references, declared graph parameters, seed salts, surface/carver/feature settings | Distinct from audible noise; retain target schemas and codec support; generation edits create a new world/profile or explicitly planned migration |
| Biome/habitat | Namespaced biome/tags, dimension, height/depth, temperature/precipitation, medium, light, block/tag predicates, structures and exclusions | Three-dimensional eligibility; a biome declaration alone does not decide every spawn |
| Entity template | Species/type, variant, model/rig, attributes, max HP, collision size, movement medium, speed, acceleration/jump/swim/fly capabilities where supported | Source defaults and original overrides distinguished; movement settings use documented units |
| Entity space | Spawn region, home/anchor, territory shape/size, roaming radius, pursuit/leash distance, vertical range, personal/pack spacing and avoidance | Regions use explicit coordinate space/dimension; hard territory, preferred habitat and activation range are different settings |
| Spawn policy | Enabled flag, spawn reason, attempt cadence/rate, relative species weight, group min/max, spread radius/pattern, cooldown, category/local/global cap, density cost, player distances and eligibility predicates | “Frequency,” spatial “spread,” and movement “speed” are separate. Vanilla adapters retain native category algorithms; custom tuning creates an explicitly custom rule profile |
| Settlement/home | Settlement/town ID, faction/role, optional required home, assigned bed/job/meeting POI, ownership/reservation, return schedule and travel range | References to real saved settlements/POIs; `hasHouse` cannot conjure a house or reserve a bed without a generator/allocation policy |
| Behavior/reactions | Sensors, hearing/vibration/sight ranges, target filters, priority/control groups, actions, schedules, cooldowns, damage/environment/interaction predicates and goals/brain providers | Registered finite behavior types; reaction result carries authoritative state changes and semantic presentation events |
| Equipment/carried items | Slot-specific held/worn items, item components, drop/pickup rules, initial inventory and capacity | Equipment, carried inventory and loot rewards are distinct; no client independently awards items |
| Treasure/loot | Table references, pools/conditions/functions, named RNG sequence or explicit seed policy, discovery/container rules and drop context | Deferred treasure state persists; map prediction does not reveal a materialized inventory. Configuring a reward does not make its loot function implemented |
| Health/combat | Max HP and supported attributes, resistances/immunities, damage/knockback/cooldown rules, death/drop policy | Current HP and combat timers are instance state. An authoring default update cannot silently heal existing entities |
| Animation/effects | Model/rig/action mapping, procedural or keyed driver, pose/layer priority, clips, speed/blend/interrupt rules, event markers, particles and material effects | Match actual authoritative actions; locomotion speed and clip playback speed are separate |
| Entity sound | Idle, movement, interaction, attack, hurt/death and special-action event refs, variant weights, pitch/volume and cooldowns | Audible sound events are separate from hearing/vibration stimuli and terrain noise |
| Environment/weather | Manual/natural mode, time/weather policy, valid states, timers/transitions and supported biome/environment callbacks | W2 controlled presentation only; full natural/environmental effects follow W4 gates |
| Biome music/ambience | Playlists, sound events, eligibility conditions, weights, delays, fades, looping, volume, transitions and fallback policy | Presentation-only unless a separately declared audible event affects AI; use the audio contracts below |

“All types of settings” means every supported field has a documented schema/units/default/scope and implemented capability, with room for namespaced extensions. It does not mean arbitrary unimplemented keys are accepted. Static physics/behavior constants exposed as overrides require explicit capability support and parity reclassification.

## Houses, towns and personal space

Separate settlement templates (what gets built), generated settlement records (what exists), POI inventory/reservations (which bed/job is available), and an entity's home/town relationship. A house can host multiple actors only under its explicit capacity policy. Spawn/assignment is transactional: reserve the valid home/space, create the entity, persist both; rollback reservations on failed creation. Removal, death, destroyed beds/workstations, relocation and reload update reservations without duplication.

Support “no home,” “prefer a home,” and “require an assigned home” as distinct policies. Auto-creating a home/town is a separate admitted generation/settlement capability, never the implicit meaning of a boolean. Territory overlap, group spacing and competing town assignments need deterministic arbitration. Renderer culling distance and simulation activation distance do not define an actor's territory.

## Biome background music and sound-file configuration

The user can select music tracks and other sound files per biome. A track entry has stable asset/event ID, source pack, media metadata/hash, selection weight, category, gain and optional supported pitch policy. Playback rules include biome/dimension/tags, Y/underground/underwater state, time/weather, player mode and explicitly registered events. Separate background music from ambient loops, occasional additions, mood sounds and positional effects.

Proposed precedence, highest first: explicit cinematic/boss override → scripted event/structure context → underwater/dimension override → biome playlist → configured general fallback. Equal-priority matches are an error unless the rule explicitly opts into weighted selection or layering. At most one primary music stream plus one bounded crossfade transition is active; ambience layers have separate declared limits. Each rule names interrupt/defer behavior. A configured silence policy can stop/defer lower-priority music; it is not the same as an absent playlist.

Settings include repeat/one-shot, minimum/maximum start delay, cooldown, avoid-immediate-repeat, fade-in/out and crossfade duration, replacement policy, category/master volume interaction, and pause/background behavior. Looping uses decoded duration/loop points where supported; missing or invalid points fail validation. Durations use seconds in authoring and one defined client scheduler. Do not consume terrain/simulation RNG for client music selection.

Audio mute/volume and missing playback files never change authoritative hearing/vibration reactions. Those sensors consume semantic gameplay stimuli under their own source-derived rules; a sound URL finishing or failing to decode is not an AI event.

Accept locally supplied/admitted pack audio assets and map existing sound-event IDs through the current resolver. Validate allowed media types/size/duration/decode capability and resource references before activation. Offline-required profiles must have all required tracks locally available. Optional external URLs, if ever supported, are a separate declared online mode with no claim of offline completeness. Do not embed operating-system paths as portable world asset IDs. Source/licensing/provenance remains attached to imported files; no audio files are imported in this task.

Missing optional audio uses an explicitly configured silence/fallback rule and reports the missing asset. Missing required audio fails that profile's audio-completeness gate. Gesture unlock, mute/category controls, resource-pack swap, world unload, stale async decoding, source cancellation and stop/fade ownership are acceptance cases. Gameplay events retain IDs for duplicate suppression; deliberate looping is not suppressed as a duplicate.

## Changes and persistence

Creation/generation settings apply to new worlds or a separately reviewed conversion. A saved world may contain instances referencing different admitted template revisions. Persist an active simulation-config epoch and its append-only revision history: resolved config/content hash, predecessor epoch, admission tick, field-change/migration policy and provenance. Each instance stores its template revision and relevant overrides. Creation descriptor remains immutable; checkpoints carry the active epoch/history references and per-instance revisions so replay/restore uses the actual rules active at each recorded tick.

Every gameplay field declares one change scope: new instances only; world-global at an authoritative safe tick; or requires an explicit instance/state migration. Spawn-attempt rate is a scheduler/global policy; max-HP template changes affect new instances unless an approved migration defines current-HP treatment. Unknown change scope is rejected. Migrations specify inventory, health, goal/home, pending timer/queue and RNG-stream handling rather than resetting them implicitly. An epoch is applied atomically with all affected state, and restored atomically before simulation resumes; failed validation/save keeps the prior epoch/state active.

Custom gameplay epochs reclassify affected fidelity axes as custom/unverified until their own acceptance evidence exists; an unchanged Java source profile ID cannot keep an overall exact claim after its rules are tuned. Presentation playlists may reload at a safe transition boundary without regenerating terrain or resetting entities. Every applied override preserves source/revision and effective value for debugging/replay.

Validation produces a canonical resolved config and a human-readable difference/provenance report. Partial failure does not publish half a config: keep the prior active revision. Unavailable behavior/animation/media capabilities remain explicit errors or declared optional fallbacks; there is no silent “close enough” exact profile.

## Plan and acceptance

1. Inventory supported settings from the target data/method dossiers and installed runtime; map source-derived defaults, custom controls and unsupported capabilities before producing gameplay files.
2. Specify schema/version/ID/ref resolution, canonical hashing, authoritative admission and persisted simulation epochs; test cycles, duplicate IDs, unknown settings, invalid units/ranges, unavailable types, unauthorized client gameplay overrides, mixed instance revisions, atomic apply/rollback/restore and deterministic resolution.
3. Connect entity templates, spawn policies and home/POI state to the existing authoritative scheduler/checkpoint seams; test frequency/spread/speed separately, failed home assignment, reload, edits and migration boundaries.
4. Connect loot/equipment/action animation policies to admitted capabilities; test carried item versus death drop, deferred treasure, duplicate events and action timing.
5. Connect biome playlists and event sounds through the existing sound map/music lifecycle; test rule precedence, transitions, invalid/missing files, cancellation, mute and offline playback with actual listening evidence.
6. Publish field documentation and a complete resolved-config/provenance report for each supported profile. Independently review config semantics and run the repository milestone gate before integration.

These are future implementation slices, not authorization. The [agent-readiness assessment](../research/2026-11-28-seeded-living-worlds/agent-readiness.md) and detailed entity/audio contracts must travel with each implementation assignment. Exact vanilla claims require unchanged source-profile rules and oracle evidence; tuned custom configurations remain useful without mislabeling their fidelity.

> **END / HANDOFF:** Return to the project-order index and [research index](../research/2026-11-28-seeded-living-worlds/README.md). Record owner, exact entry document, dependency-ready scope, evidence gaps and next visible acceptance target. Implementation requires its own authorization and gates; only full accepted projects receive a serialized release checkpoint. This documentation makes no version bump or push.

<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Shared foundations and content support**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Minecraft player and web mod review

Three independent AI reviewers examined the plan from player progression, Minecraft web hosting and coverage bookkeeping perspectives. The changes below amend the task acceptance criteria. All scenarios are planned. Runtime capture will determine the original values, active configurations and any differences that require a product decision.

The release graph previously allowed sign-off without completing the native-world conformance, network topology, progression and world-generation tasks. It now requires all four. A second issue affected combined fixtures. Neither original pack can supply an observed trace of a machine from one running aboard a ship from the other. Such a fixture now carries both source captures, the explicit combined rule and an independently derived expected result. The original and combined claims receive separate evidence.

A fresh disk check matched all 2,660 indexed source files to their SHA-256 digests. Re-enumerating the mods, config, resources, resourcepacks, shaderpacks, schematics, scripts, datapacks, defaultconfigs and localconfigs directories found zero additional files in those directories. The original inventory intentionally selected paths. The current options files also contain 95 Voltz and 190 Create keybinding entries. R2 must compare clean pack defaults, active bindings and input collisions using synthetic profiles. User-specific waypoints, screenshots, account data and existing personal worlds are outside the reference fixture set.

## What to verify first

| Priority | Risk | First evidence that would change the assessment |
|---|---|---|
| First | A passing crafting test can hide an unreachable Survival recipe or a duplicated output. | Trace a real recipe from gathering to crafting and automation. Check the ordinary inventory UI and a second player's view. |
| First | A world can appear saved but reopen with mixed player, chunk and provider state. | Interrupt competing writes, then restore both export formats into fresh offline profiles. Compare the nested paths and every opaque payload. |
| First | A development build can pass offline checks that bypass the release worker. | Disconnect upstream internet, keep localhost available, and launch the installed production build from a clean profile. |
| Next | Two independently faithful mods can disagree about who owns an item, a signal or a moving machine. | Record both original endpoints. For the combined world, specify ownership, tick order and behavior when either feature is disabled. Review any choice that changes what the player sees. |

The next separately authorized activity is reference capture in disposable copies of both pinned installations. Record initialized registries, effective settings and a fresh Survival route in each. Expand the resulting discrepancies into bounded tickets before converting content. The largest remaining feasibility questions concern moving-body physics, durable saves and local multiplayer at a measured workload. [Confidence assessment](../../modpack-parity-spec/CONFIDENCE_AND_GATES.md)

## What a player must be able to do

| Scenario | Task owners | Reference subjects |
|---|---|---|
| [Both packs in a fresh offline Survival world](#survival) | C2 C3 C4 | V-007 V-010 V-039 V-040 C-018 C-049 |
| [Recover one inventory after death](#recovery) | F3 S6 C4 | V-044 C-017 C-069 C-007 C-032 |
| [Maps, waypoints and controls in real play](#navigation) | C5 | V-067 C-081 C-082 V-029 C-056 |
| [Use an authored Create schematic](#schematics) | R2 C3 | C-018 C-073 |
| [Edit a live multipart circuit](#circuit) | S2 C2 C4 | V-003 V-054 V-055 V-056 |
| [Hold, place, target and break custom blocks](#voxel) | F1 F5 A4 | V-013 C-034 |
| [Restore an exported world in a fresh offline profile](#export) | F4 F7 | Native world menu, folder and ZIP export |
| [Cold start the actual local distribution](#cold) | P6 V5 | Existing local package, service worker and assets |
| [Join with a mismatched local installation](#peers) | F5 V3 | Both collections, local host and guest |
| [Use voice groups and proximity on disconnected LAN](#sound) | V4 C5 | C-080 C-072 C-004 |
| [Keep every input and active requirement accounted for](#coverage) | R2 R3 R4 C1 | Both installed source trees and evidence ledgers |
| [Compare original behavior and combined rules](#merge) | C3 C4 | Both pinned packs, tags and override order |
| [Check a playable workload and safe resource release](#capacity) | V1 V2 | Ten workload classes in the performance plan |
| [Recover the latest acknowledged save across overlapping writes](#writers) | F3 F4 | Visibility, blur, autosave, export, disconnect and second tab |
| [Craft through the real inventory window](#craft) | F2 F6 S1 | Player inventory, crafting table, machine UI and both clients |
| [Sustain a growing world for at least eight hours](#soak) | V1 V2 V5 | Program work package P14-08 |

<a id="survival"></a>

### Both packs in a fresh offline Survival world

Start with normal inventory on a recorded seed. Discover materials, inspect both conflicting recipes, craft the chosen output manually and through each applicable automation path, then use it to reach a captured milestone in each collection. Exit and reopen mid-route. Follow the captured technology tree, quest prerequisites and space milestones through endgame, recording the first unreachable step.

**Pass condition.** Every ingredient has a reachable source and every required milestone is attainable with the configured rules. Retain acquisition, consumption, output and save traces. Run separate original progression routes as the baseline.

<a id="recovery"></a>

### Recover one inventory after death

Die with a populated backpack, equipped accessory and recorded XP under each relevant keepInventory setting. Rejoin with a second player present. Try recovery with and without the source permissions. Disable each recovery endpoint in turn before recovery, then restore it.

**Pass condition.** Each stack and nested payload has exactly one owner before and after recovery. XP and permissions follow the documented combined rule. Check grave, corpse, world drops and respawn inventory together.

<a id="navigation"></a>

### Maps, waypoints and controls in real play

Create a waypoint on synthetic terrain, travel dimensions, rejoin, disable one map and restore it. Exercise the captured fair-play/server restrictions. From recipe UI/chat/terminal switch to machine and vehicle controls on supported keyboard, controller and touch paths.

**Pass condition.** Correct dimension, world and player retain the waypoint. Restricted information stays hidden. Actions fire once in the intended input context, bindings survive reload, and reduced cosmetic motion preserves action timing.

<a id="schematics"></a>

### Use an authored Create schematic

Classify all four installed schematic files and capture what the original accepts. For one working example, select, preview, rotate, supply materials, place and reload. Exercise a missing block, exhausted material and cancellation.

**Pass condition.** Orientation, placed states, cost and retained block data match the captured workflow. Each installed file receives its own disposition. Also replay an applicable Ponder instruction and operate a captured train station/schedule through unload and return.

<a id="circuit"></a>

### Edit a live multipart circuit

Place multiple parts in one voxel, rotate a supported gate, supply a timed pulse, remove one part and reload the chunk. Record ordered signals, face connections, hit targets and drops. Use a native redstone switch and lamp driving a sided machine across a chunk boundary. Test the wrong face, blocked output and saving with a pulse pending.

**Pass condition.** Reference timing and state transitions agree. Removing one part keeps its neighbors, their connections and their saved identities. Verify exactly one machine output and the expected lamp state after reopening.

<a id="voxel"></a>

### Hold, place, target and break custom blocks

Use two visually similar, distinct logical blocks at a chunk border. A guest places, targets, uses and breaks a variant. Remesh, reconnect, test supported renderer backends, and repeat after disable/restore.

**Pass condition.** Inventory stack, transmitted registry mapping, collision/raycast, rendered state, harvested drop and reloaded logical ID agree on both clients. An unknown variant retains its bytes.

<a id="export"></a>

### Restore an exported world in a fresh offline profile

Export a committed generation with nested dimension regions, two players, container metadata and an unknown provider. Import each supported export format into a clean profile. Interrupt copying and simulate quota exhaustion.

**Pass condition.** Unmodified payloads keep their exact relative paths and digests. Reopened contents, inventories and ownership match. Incomplete exports are reported, and the original remains usable.

<a id="cold"></a>

### Cold start the actual local distribution

Disconnect WAN before opening the installed build in a clean browser. Allow only required local origins. Open a world, enable an installed but unused feature, visit another dimension and reopen. Interrupt an upgrade while an old tab is open.

**Pass condition.** Record outbound attempts including workers and deferred audio/model fetches. Asset closure, shell and save generation are coherent. Test the real production worker and its revision for builds that use it, and the direct local-file serving path for builds that omit it.

<a id="peers"></a>

### Join with a mismatched local installation

Use the same Minecraft version with differing gameplay module version, registry map, rules/config or required digest. Repeat with equivalent definitions received in different order, then join and reconnect a compatible guest.

**Pass condition.** Before spawning, negotiate the gameplay ABI and canonical definitions. Report actionable differences, leave host state untouched on rejection, respect permitted cosmetic differences and converge after one accepted transaction.

<a id="sound"></a>

### Use voice groups and proximity on disconnected LAN

With three peers, walk in/out of proximity, join and leave a group, use mute/PTT and switch devices where the original supports it. Deny permission, then disconnect and reconnect.

**Pass condition.** Capture each listener's expected audibility, spatial effect, group isolation and mute behavior from the installed configuration. No unintended transmission or leaked media tracks. Compare environmental audio layers separately.

<a id="coverage"></a>

### Keep every input and active requirement accounted for

Reconcile exact pack/path/digest and occurrence IDs, including nonpackage files, nested providers, generated states, inactive entries and second dependencies of the same consumer. Remove one prior requirement and add two others. Try a stale pass from a different build/config.

**Pass condition.** Report the removed ID and missing dependency even though counts rise. Every prior ID has a successor or evidenced disposition. A required unavailable feature stays open. Accept evidence only for the named input, build, axis and scope.

<a id="merge"></a>

### Compare original behavior and combined rules

Feed an ordinary override, a merging tag with replace semantics, and two independently captured endpoints on the same ship. Exercise both source orders and an endpoint-off configuration.

**Pass condition.** Select the effective ordinary resource and apply the correct ordered tag merge. A combined fixture cites both inputs and a versioned interaction rule with independently derived expectations. Report original fidelity and combined behavior separately.

<a id="capacity"></a>

### Check a playable workload and safe resource release

Record workload, device, browser, seed, preset and repeat count. Run correctness traces alongside frame/tick percentiles, interaction latency, heap/GPU/worker memory, local I/O and network traffic. Include reload and long-session cases.

**Pass condition.** A missing required metric, unsupported device claim, exceeded budget or changed game outcome leaves the corresponding claim open. Report the measured capacity with the build digest.

<a id="writers"></a>

### Recover the latest acknowledged save across overlapping writes

Delay writer A and let the next tick request B. Trigger blur and autosave together, open a second tab, then interrupt the active writer and recover. Reopen after quota failure at each commit boundary. Delay provider autosave, player level.dat writes and browser filesystem flush independently. Recover into a fresh session.

**Pass condition.** Serialize or coalesce saves per world, publish by monotonic generation and fence stale owners. Retain one coherent generation across player, regions and providers. Late completion of A cannot overwrite a newer acknowledged save.

<a id="craft"></a>

### Craft through the real inventory window

Test vanilla 2×2 crafting, a 3×3 recipe, an alternate mod result and shift-click with an occupied cursor/full inventory. Include a returned container or tool, duplicate input and two concurrent viewers.

**Pass condition.** Exactly one authoritative operation consumes inputs and awards the chosen result. Host and guest see identical slots/cursor after reject, reconnect and reload. Preserve the normal crafting action and discoverable recipe selection.

<a id="soak"></a>

### Sustain a growing world for at least eight hours

Run a mixed factory/ship/exploration session with chunk churn, growing saves and 20 feature transitions. Include interrupted writes and reopening an older supported save. Compare steady-state samples across the run.

**Pass condition.** Preserve inventories, progress and provider state after recovery. Report raw timestamps, growth and device-specific ceilings. A shorter capture leaves the eight-hour requirement open.

## Source-specific reasons for the browser checks

- The current inventory path recognizes a set of known windows and includes local creative-slot mutations for crafting. Follow a real player's click all the way to the authority. [Inventory window code](../../../src/inventoryWindows.ts:86)
- World export recurses with a cumulative relative path inside an already scoped ZIP folder. A multi-level fixture can expose duplicated directory prefixes. [Export code](../../../src/builtinCommands.ts:24)
- Automatic saves can originate in both UI lifecycle and timer paths. Multiple requests need an ordered publication boundary. [UI save triggers](../../../src/globalDomListeners.ts:6) and [timer](../../../src/flyingSquidEvents.ts:17)
- Development/Cypress unregisters workers and single-file builds skip registration. The production release journey needs its own browser run. Include the startup configuration in the offline closure. [Worker registration](../../../src/serviceWorker.ts:5) and [app configuration](../../../src/appConfig.ts:145)
- The join link carries peer identity and base version. Verify module negotiation on the actual local transport before accepting a player. [Local connection](../../../src/localServerMultiplayer.ts:25) and [channel registration](../../../src/customChannels.ts:13)

The checkpoint must also wait for provider autosave, player metadata and filesystem flushes. Inject delayed and failed flushes before acknowledging a generation. [World save coordination](../../../src/flyingSquidUtils.ts:33) and [browser storage adapter](../../../src/browserfs.ts:129)

## Release evidence

R4 records an expected requirement set for each source and preserves changes between revisions. C1 expands those IDs into object and scenario tests. Each of the 135 earlier work packages retains its own acceptance text and a named primary owner in the [program task map](2026-11-28-program-task-map.json). V5 checks every active program obligation, scenario and applicable acceptance axis against the current release candidate. A missing row or an untested required behavior leaves the claim open.

The formal gate covers exact references, required combined behavior, asset rights, offline installs and measured device capacity. The plans still require runtime observations of generated content, effective settings, multiplayer behavior and animation. The review checked document coverage and code paths. It supplies no measured gameplay parity percentage.

[Component dossiers](../../modpack-parity-spec/MOD_COVERAGE.md) · [Original phase acceptance criteria](../../modpack-parity-spec/EXECUTION_BACKLOG.md) · [Performance workloads and budgets](../../modpack-parity-spec/DEPENDENCIES_AND_PERFORMANCE.md) · [Accepted design](../specs/2026-11-28-offline-modpack-extension-design.md)



<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Shared foundations and content support**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->

# Agent society tool catalog (M1 frozen list)

**Spec:** [2026-11-28-agent-society-design.md](../specs/2026-11-28-agent-society-design.md)

MCP tools and CLI subcommands share these operation ids. Adding/removing an id after M1 job freeze requires a recorded scope change.

Machine-readable contract (args, codes, seat binding, parity rule): [agent-society-catalog.contract.json](agent-society-catalog.contract.json). Markdown below is human-readable; **contract JSON wins** on conflict.

**Excluded from M1 functional denominator:** `set_modes` (not shipped in M1).

## Session / body

| id | args | outcome |
|---|---|---|
| `get_self` | — | citizen, position, health, hunger, action |
| `cancel_action` | — | `{ ok, code }` |
| `register_human` | `{ citizenId, displayName }` | registers human citizen (CLI/host; see contract) |

## Sense (budgeted)

| id | args | outcome |
|---|---|---|
| `look_around` | `{ radius? }` | summary blocks/entities within budget |
| `inventory` | — | item stacks |
| `craftable` | — | recipe names craftable now |
| `container_peek` | `{ kind? }` | nearest matching container summary |

## Move / explore

| id | args |
|---|---|
| `go_to` | `{ x,y,z }` \| `{ player }` \| `{ placeName }` + `closeness?` |
| `follow` | `{ player, distance? }` |
| `move_away` | `{ distance }` |
| `search_block` | `{ type, range }` |
| `remember_place` | `{ name }` |
| `list_places` | — |

## Gather / craft / build

| id | args |
|---|---|
| `collect_blocks` | `{ type, num }` |
| `place_block` | `{ type, x, y, z }` |
| `craft` | `{ recipe, times }` |
| `smelt` | `{ item, times }` |
| `activate` | `{ type }` |

## Inventory / social chat

| id | args |
|---|---|
| `equip` | `{ item }` |
| `consume` | `{ item }` |
| `give` | `{ player, item, num }` |
| `say` | `{ message, channel?: "public"\|"whisper", to? }` |

## Society

| id | args |
|---|---|
| `friend_add` | `{ id, citizenId, note? }` |
| `friend_list` | — |
| `group_create` | `{ id, name }` |
| `group_add` | `{ groupId, citizenId, role }` |
| `group_get` | `{ groupId }` |
| `plan_create` | `{ id, groupId, goal, tasks[] }` (tasks include explicit task `id`s) |
| `plan_update_task` | `{ planId, taskId, status, evidence? }` |
| `plan_get` | `{ planId }` |
| `claim_create` | `{ id, planId, name, min, max }` |
| `claim_list` | `{ planId? }` |
| `society_export` | — | canonical society JSON |

## Meta

| id | args |
|---|---|
| `help` | — | catalog subset |

**Parity rule:** Every id above except `register_human` must exist on both MCP and CLI with identical args and outcome codes (see contract `mcpCliParityDenominator`). `register_human` is CLI/hostApi only. Missing required transport is an exact failure.

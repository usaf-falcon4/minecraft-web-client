# Agent society schema (M1)

**Spec:** [2026-11-28-agent-society-design.md](../specs/2026-11-28-agent-society-design.md)

Canonical document: `society.json` beside the world folder. Writes use write-temp-then-rename. Schema version field is required.

```json
{
  "schemaVersion": 1,
  "worldId": "string",
  "updatedAt": "ISO-8601",
  "citizens": [
    {
      "id": "uuid",
      "displayName": "string",
      "kind": "human|agent",
      "online": false,
      "seatId": "string|null"
    }
  ],
  "friendships": [
    {
      "id": "uuid",
      "a": "citizenId",
      "b": "citizenId",
      "note": "string",
      "createdAt": "ISO-8601"
    }
  ],
  "groups": [
    {
      "id": "uuid",
      "name": "string",
      "members": [{ "citizenId": "uuid", "role": "string" }],
      "createdAt": "ISO-8601"
    }
  ],
  "plans": [
    {
      "id": "uuid",
      "groupId": "uuid",
      "goal": "string",
      "status": "active|completed|cancelled",
      "tasks": [
        {
          "id": "uuid",
          "assigneeId": "citizenId|null",
          "title": "string",
          "status": "todo|doing|done|blocked",
          "evidence": "string|null"
        }
      ],
      "createdAt": "ISO-8601"
    }
  ],
  "claims": [
    {
      "id": "uuid",
      "planId": "uuid",
      "name": "string",
      "min": { "x": 0, "y": 0, "z": 0 },
      "max": { "x": 0, "y": 0, "z": 0 },
      "createdAt": "ISO-8601"
    }
  ]
}
```

## Invariants

- All entity `id` values are unique within the document.
- Friendship `a` and `b` are distinct citizen ids; undirected uniqueness on sorted pair `(min(a,b), max(a,b))`.
- Group member `citizenId` values are unique within a group; each must reference an existing citizen.
- Plan `groupId` must reference an existing group.
- Plan task ids unique within a plan; `assigneeId` null or existing citizen.
- Setting task status to `done` requires non-null `evidence` string (skill returns `EVIDENCE_REQUIRED` otherwise).
- Claim `planId` must reference an existing plan; `min` ≤ `max` per axis; claim names unique per plan.
- M1 frozen scenario uses **one** group and **one** plan with `status: active` until tasks complete (then plan may become `completed`). Do not use the phrase “active group”; groups have no status field — uniqueness is by scenario membership counts.

## Durability projection

For reconnect hash checks, canonicalize then remove:

- top-level `updatedAt`
- every `citizens[].online`

Array sort keys (ascending string):

| path | sort key |
|---|---|
| `citizens` | `id` |
| `friendships` | `id` |
| `groups` | `id` |
| `plans` | `id` |
| `claims` | `id` |
| `groups[].members` | `citizenId` |
| `plans[].tasks` | `id` |

Hash SHA-256 of the projected canonical JSON (stable key order, arrays sorted as above, UTF-8, LF, no insignificant whitespace). Entity ids are UUID strings (8-4-4-4-12 hex).

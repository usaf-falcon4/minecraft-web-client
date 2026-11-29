# Communications backend

A standalone control service for a Minecraft community: guest identity, teams, public/private text, base markers, presence and authorized LiveKit voice/video room access. It runs in its own Node process. No new packages were added; it uses this repository's existing Express, ws, TypeScript and tsx installation.

## Run

From the repository/worktree root, with Node 22+ and dependencies installed:

```powershell
pnpm comms:start
```

If pnpm cannot verify itself against the registry, use the equivalent command without bypassing its verification:

```powershell
node --import tsx services/comms/index.ts
```

Default URL: `http://127.0.0.1:8090`. `GET /health` reports service/media availability and pending retirement count. Team and text functionality works without a LiveKit deployment. Media credentials return HTTP 503 until configured.

| Environment | Default / purpose |
|---|---|
| `COMMS_HOST` | `127.0.0.1`; non-loopback binding requires explicit origins |
| `COMMS_PORT` | `8090` |
| `COMMS_ORIGINS` | `http://localhost:3000`; comma-separated exact browser origins, no trailing slash or wildcard |
| `COMMS_DATA_FILE` | `.comms-data/state.json`; keep custom locations outside version control |
| `LIVEKIT_URL` | Optional `wss://` origin; `ws://` is for trusted local development |
| `LIVEKIT_API_KEY` | Backend-only LiveKit API key |
| `LIVEKIT_API_SECRET` | Backend-only signing secret, at least 32 characters |

Set all three LiveKit variables together. Environment files are not automatically loaded; export variables or use Node's `--env-file` with your ignored local file. Never put credentials in browser configuration, request URLs or committed files. Media secrets are never returned to players.

For remote deployment, place this service behind a TLS reverse proxy that supports WebSocket upgrades, set an explicit origin allowlist, configure trusted local/LAN HTTPS certificates if internet-independent access is required, and configure LiveKit UDP/TURN connectivity. The service does not trust forwarded IP headers. IP limits therefore aggregate clients behind a reverse proxy; tune the front proxy or introduce explicitly vetted proxy trust before large deployments. One instance serves one community.

## Authentication and recovery

`POST /v1/guests` with `{"name":"Alice"}` returns `{user, token, recoveryKey, expiresAt}`. Names are unverified display names, not proof of a Minecraft account. The service returns each recovery key only at identity creation. Save the user ID and recovery key securely; it is the credential that can recover the same identity without a login screen.

Protected HTTP requests use `Authorization: Bearer <token>`. Tokens expire after 30 days. `POST /v1/sessions` with `{userId,recoveryKey}` replaces the session token, preserves teams, disconnects old authenticated sockets and retires previous media rooms. `DELETE /v1/session` revokes the active session, preserving identity and membership for later recovery. Do not send recovery keys to the game server or share them in invitations.

Only credential hashes are persisted. Losing both the active token and recovery key loses self-service access to that identity. There is no email/password recovery or Minecraft identity verification in this milestone.

## HTTP API

Bodies are JSON objects, up to 16 KiB. Responses are JSON. Authenticated commands return HTTP 200; identity creation returns 201. Error responses contain `error`. HTTP 400 means invalid input, 401 invalid session, 403 denied access, 409 conflict/capacity, 413 oversized input, 429 throttled, and 503 unavailable media/retirement.

Path IDs are authoritative and cannot be overridden by body fields. Commands with no extra fields accept `{}`.

| Method and route | Body / result |
|---|---|
| `POST /v1/guests` | `{name}` → guest credentials |
| `POST /v1/sessions` | `{userId,recoveryKey}` → replacement credentials |
| `DELETE /v1/session` | Revoke current session |
| `GET /v1/state` | Current self, public roster/team summaries, authorized teams, invitations and channel epochs |
| `POST /v1/teams` | `{name,description?,joinPolicy?}` → `{id,channelId}`; default policy `invite` |
| `PATCH /v1/teams/:teamId` | `{name?,description?,joinPolicy?}`; manager |
| `DELETE /v1/teams/:teamId` | Owner only |
| `POST /v1/teams/:teamId/join` | Join open/invited team or request membership |
| `POST /v1/teams/:teamId/leave` | Members/officers; owner transfers or deletes first |
| `POST /v1/teams/:teamId/invitations` | `{userId}`; manager invites existing hub identity |
| `POST /v1/teams/:teamId/requests/:userId` | `{accept:boolean}`; manager approves/rejects |
| `POST /v1/teams/:teamId/members/:userId` | `{action:"kick"|"ban"|"unban"|"promote"|"demote"|"transfer"}` |
| `POST /v1/teams/:teamId/channels` | `{name}`; manager creates private channel |
| `PATCH /v1/channels/:channelId` | `{name}`; manager |
| `DELETE /v1/channels/:channelId` | Manager; last team channel cannot be deleted |
| `POST /v1/teams/:teamId/bases` | `{label,x,y,z,dimension,access?}` → `{id}`; manager |
| `PATCH /v1/teams/:teamId/bases/:baseId` | Any base fields; manager |
| `DELETE /v1/teams/:teamId/bases/:baseId` | Manager |
| `GET /v1/channels/:channelId/messages` | `?before=<message-id>&limit=50`; maximum 100 |
| `POST /v1/channels/:channelId/messages` | `{text,clientId}` → message |
| `POST /v1/channels/:channelId/media` | Current room credentials and proposed audio-first client policy |

Join policies are `open`, `request`, `invite`. Roles are `owner`, `officer`, `member`. Managers are owners/officers. Officers can remove ordinary members, but cannot change roles, transfer ownership, unban or remove officers/owners. Only owners delete teams or manage officer roles. A kick allows a future join according to policy; a ban prevents joining until the owner unbans.

The public `lobby` channel reaches all connected hub clients. Each team starts with a General channel; all channels of that team are private to its members. Base `access` is `members` (default) or `officers`. Dimensions use namespaced identifiers such as `minecraft:overworld`. Previously delivered coordinates/messages cannot be erased from a former member's device.

Text messages have a 2,000-character maximum and monotonically increasing IDs. Reusing a `clientId` by the same sender in the same channel returns the original message; different text with that ID is rejected. Deduplication is limited to retained history: last 200 messages/channel. Render messages/names as text, never HTML.

## Realtime protocol

Connect `ws(s)://<backend>/v1/events`, then immediately send:

```json
{"type":"authenticate","token":"<session-token>"}
```

Credentials never appear in the URL. Authenticate within 5 seconds. Server events:

- `{"type":"ready","state":...}`: initial authorized snapshot.
- `{"type":"state","state":...}`: replace the previous snapshot; team changes, roster/presence and media epochs.
- `{"type":"message","message":...}`: a message for a channel this identity currently has permission to read.

Mutations use HTTP. The server uses protocol-level WebSocket ping/pong for heartbeat. Reconnect with the current token, replace state from `ready`, then fetch channel history to reconcile missed messages. Deduplicate live/replayed messages by ID. A reset epoch means disconnect that media room, obtain fresh credentials, and rejoin; never reuse credentials from the previous epoch. A resumed session invalidates the previous session token.

Defaults bound active sockets (128 total, 16/IP, 4/identity), frame payloads (1 KiB), buffered outbound data (256 KiB threshold), guests/recoveries (10/min/IP), HTTP (600/min/IP, 120/min/identity) and upgrades (30/min/IP). State caps are 2,000 identities, 100 teams, 500 channels, 10 channels/team, 50 bases/team, 1,000 pending retired rooms and 16 MiB serialized state. This is a bounded small-community service, not an internet-scale identity provider. Public anonymous enrollment also needs an operator's abuse controls at the proxy when exposed broadly.

## Media isolation and quality contract

The backend never captures, encodes, decodes or forwards audio/video frames. LiveKit forwards media; a separately isolated browser communication surface must own its LiveKit client, capture/playback and video elements. The game exchanges small control messages rather than raw frames. A worker is not an OS process; browser-specific process isolation must be tested separately.

The credential response includes `policy`, with `clientEnforcementRequired: true`: mono Opus at a proposed 24 kbps, silence suppression, adaptive video subscriptions, dynacast, a four-tile limit, a proposed 640×360/15 fps/400 kbps ceiling per video and audio-only fallback. **These are client instructions, not media-server enforcement or measured performance.** The future client should reduce video layers/resolution/frame rate on poor bandwidth/CPU, unsubscribe hidden tiles, prioritize speech and recover quality gradually. The existing in-game voice implementation is unchanged and does not yet consume this service.

JWTs expire after 120 seconds and authorize exactly one room, microphone/camera tracks and subscriptions, with data publishing and admin capabilities absent/disabled. Hub chat stays on the backend for authorization/history. This is transport encryption through LiveKit, not a claim of end-to-end encryption.

When a member is removed/leaves, a channel/team is deleted, or a session is revoked/recovered, affected room generations rotate. Issued old generations are durably queued for deletion through LiveKit's documented RoomService API. New credentials are blocked while retirement remains pending. Cached tokens can recreate retired room names but cannot join the new generation used by remaining members.

If room deletion fails, the membership change is still committed and backend authorization changes immediately; the command returns 503 with `committed:true` and `result`. Do not blindly retry non-idempotent commands. Existing old streams may continue while LiveKit is unreachable. The service retries retirement every five seconds and after commands; pending retirements survive restart. Recovery returns its replacement credential with `mediaRetirementPending:true` during an outage, so the caller does not lose access. Listen for state epochs and leave old rooms immediately even if cleanup is pending.

Protocol references: [LiveKit grants](https://docs.livekit.io/frontends/reference/tokens-grants/) and [RoomService HTTP API](https://docs.livekit.io/reference/other/roomservice-api/).

## Storage and operations

Versioned JSON snapshots are committed serially using copy-on-write, a synced temporary file and atomic rename. A failed commit leaves in-memory state unchanged. The file lock prevents two writers using the same path. Stop the service before backups/restores. Startup rejects corrupt/incompatible snapshots instead of replacing them.

After a hard crash, confirm the old process is stopped before manually deleting its `<data-file>.lock`; never remove a live writer's lock. Snapshot files contain private chat/base data and recovery/session hashes: restrict access and protect backups. POSIX modes are requested, but Windows deployments must enforce appropriate directory ACLs. This storage is single-process and bounded; scale-out requires a transactional shared store and coordinated room generations, which are outside this milestone.

## Verification

```powershell
pnpm comms:test
pnpm comms:typecheck
```

Direct equivalents:

```powershell
node --import tsx --test services/comms/domain.test.ts services/comms/media.test.ts services/comms/server.test.ts
node node_modules/typescript/bin/tsc -p services/comms/tsconfig.json
```

The integration tests use real HTTP/WebSocket clients. Media tests independently verify JWT signatures/grants and exercise a local HTTP implementation of LiveKit's room-deletion contract. They do not prove compatibility with a running LiveKit deployment, actual microphone/video quality, browser process isolation or game frame-time impact. Those require the later isolated-client and deployment milestone.

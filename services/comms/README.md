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

Default URL: `http://127.0.0.1:8090`. `GET /health` reports service/media availability, the pending retirement count, `mediaCleanupFailed`, and `cleanupOverflow`. `cleanupOverflow` is `true` while either bounded cleanup queue (1000 entries) is at capacity, so a further retirement may be unrecorded; it clears once the queues drain. It is derived from the same state snapshot as `retirementPending`, and it reports the overflow to any client, not only the one whose command caused it. Team and text functionality works without a LiveKit deployment. Media credentials return HTTP 503 until configured.

| Environment | Default / purpose |
|---|---|
| `COMMS_HOST` | `127.0.0.1`; non-loopback binding requires explicit origins |
| `COMMS_PORT` | `8090` |
| `COMMS_ORIGINS` | `http://localhost:3000`; comma-separated exact browser origins, no trailing slash or wildcard |
| `COMMS_DATA_FILE` | `.comms-data/state.json`; keep custom locations outside version control |
| `COMMS_TRUST_PROXY_HOPS` | `0`; explicitly trusted reverse-proxy hop count, integer 0–10 |
| `LIVEKIT_URL` | Optional `wss://` origin; `ws://` is for trusted local development |
| `LIVEKIT_API_KEY` | Backend-only LiveKit API key |
| `LIVEKIT_API_SECRET` | Backend-only signing secret, at least 32 characters |

Set all three LiveKit variables together. Environment files are not automatically loaded; export variables or use Node's `--env-file` with your ignored local file. Never put credentials in browser configuration, request URLs or committed files. Media secrets are never returned to players.

For remote deployment, place this service behind a TLS reverse proxy that supports WebSocket upgrades, set an explicit origin allowlist, configure trusted local/LAN HTTPS certificates if internet-independent access is required, and configure LiveKit UDP/TURN connectivity. Non-loopback listeners require a `wss://` LiveKit URL when media is configured. One instance serves one community.

Forwarded IP headers are ignored by default. Set `COMMS_TRUST_PROXY_HOPS=1` for one trusted proxy; HTTP enrollment/recovery and WebSocket limits then use the nearest forwarded client address. Larger hop counts walk from the socket toward the client. The proxy must overwrite untrusted forwarded headers, and every route to the service must have the configured number of trusted hops; prevent direct access to a trusted-proxy listener. Health checks and unknown routes do not share a global IP request bucket with authenticated users. Authenticated HTTP limits are per identity.

## Authentication and recovery

`POST /v1/guests` with `{"name":"Alice"}` returns `{user, token, recoveryKey, expiresAt}`. Names are unverified display names, not proof of a Minecraft account. The service returns each recovery key only at identity creation. Save the user ID and recovery key securely; it is the credential that can recover the same identity without a login screen.

Protected HTTP requests use `Authorization: Bearer <token>`. Tokens expire after 30 days. `POST /v1/sessions` with `{userId,recoveryKey}` replaces the session token, preserves teams, disconnects old authenticated sockets and cleans up previous media access. `DELETE /v1/session` revokes the active session. Identities with team roles remain recoverable. On successful new enrollment, expired or revoked identities without any team role are reclaimed, including their retained messages, invitations, requests and bans; their names become available and their recovery keys stop working. Recover before reclamation to keep an orphaned identity. Do not send recovery keys to the game server or share them in invitations.

Names (guest/team/channel names and base labels) reject Unicode format, line-separator and paragraph-separator characters. New names are NFKC-normalized; guest and team uniqueness compares normalized names without case.

Only credential hashes are persisted. Losing both the active token and recovery key loses self-service access to that identity. There is no email/password recovery or Minecraft identity verification in this milestone.

## HTTP API

Bodies are JSON objects, up to 16 KiB. Responses are JSON. Authenticated commands return HTTP 200; identity creation returns 201. Error responses contain `error`. HTTP 400 means invalid input, 401 invalid session, 403 denied access, 409 conflict/collection quota, 413 oversized input, 415 unsupported JSON encoding, 429 throttled, 503 unavailable media/retirement, and 507 exhausted snapshot capacity (no state change).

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
| `DELETE /v1/teams/:teamId/invitations/:userId` | Manager withdraws an invitation; repeated withdrawal is harmless |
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

Text messages have a 2,000-character maximum and monotonically increasing IDs. Reusing a `clientId` by the same sender in the same channel returns the original message with `duplicate:true`, without another live broadcast or byte-quota charge; different text with that ID is rejected. Deduplication is limited to retained history: at most 200 messages and 16 KiB of serialized message JSON per channel, evicting oldest messages first. Existing snapshots adopt the byte cap on startup, keeping the newest messages. With 500 channels, retained history consumes at most 8 MiB of the 16 MiB snapshot limit. Render messages/names as text, never HTML.

Base creation always allocates a new ID and counts against the 50-base cap, ignoring any body `baseId`. Updates and deletion require a path ID.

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

Defaults bound active sockets (128 total, 16/IP, 4/identity), frame payloads (1 KiB), buffered outbound data (256 KiB threshold), guests/recoveries (10/min/IP), authenticated HTTP (120/min/identity) and upgrades (30/min/IP). Each identity can own 3 teams, create 20 retained channels (including General channels), send 64,000 UTF-8 text bytes per minute, and count generation rotations per minute (10 per actor). The budget is advisory: kicks, bans, deletions and private-session revocations are never rejected by it; over budget, pending room cleanups merge into the existing batch. Ownership transfer also enforces the receiving owner's quota. Creation/byte/rotation accounting survives restart; deleting a channel releases its creator's retained-channel quota. Old snapshots without channel attribution retain their channels; the creator quota applies to attributed channels.

State caps are 2,000 identities, 100 teams, 500 channels, 10 channels/team, 50 bases/team, 1,000 pending retired rooms, 1,000 pending participant removals and 16 MiB serialized state. The limiter keeps at most 10,000 keys, removes expired keys first and then evicts the least recently used key so saturation cannot deny every new identity/IP. Evicted keys start a new window on their next use. This is a bounded small-community service, not an internet-scale identity provider. Public anonymous enrollment also needs an operator's abuse controls at the proxy when exposed broadly.

## Media isolation and quality contract

The backend never captures, encodes, decodes or forwards audio/video frames. LiveKit forwards media; a separately isolated browser communication surface must own its LiveKit client, capture/playback and video elements. The game exchanges small control messages rather than raw frames. A worker is not an OS process; browser-specific process isolation must be tested separately.

The credential response includes `policy`, with `clientEnforcementRequired: true`: mono Opus at a proposed 24 kbps, silence suppression, adaptive video subscriptions, dynacast, a four-tile limit, a proposed 640×360/15 fps/400 kbps ceiling per video and audio-only fallback. **These are client instructions, not media-server enforcement or measured performance.** The future client should reduce video layers/resolution/frame rate on poor bandwidth/CPU, unsubscribe hidden tiles, prioritize speech and recover quality gradually. The existing in-game voice implementation is unchanged and does not yet consume this service.

JWTs expire after 120 seconds and authorize exactly one room, microphone/camera tracks and subscriptions, with data publishing and admin capabilities absent/disabled. Hub chat stays on the backend for authorization/history. This is transport encryption through LiveKit, not a claim of end-to-end encryption.

Kicks/bans, channel/team deletion, and session revocation/recovery affecting private team channels rotate those room generations. Issued old generations are durably queued for `RoomService/DeleteRoom`. New credentials are blocked only for channels with pending generation cleanup, or for the departing identity in a channel with its own pending participant removal. Unrelated credentials do not wait for cleanup.

Public lobby and open-team session revocation/recovery and voluntary team leave queue `RoomService/RemoveParticipant` for just that identity, preserving everybody else's room generation. Resume never rotates a channel the user can still access; revoke rotates only private team channels. Its API JWT grants room administration for exactly that room. A cached token for an unchanged room can rejoin until its 120-second expiry; public rooms remain publicly accessible. Private forced removals retain generation rotation so cached tokens cannot join the new generation used by remaining members.

If a command's room deletion or participant removal remains pending, the membership change is still committed and backend authorization changes immediately; the command returns 503 with `committed:true` and `result`. If a cleanup queue is full (1000 entries), the change still commits; the room that could not be queued is reported by the same 503 response and is not retried, so old streams end only when LiveKit is reached by another cleanup or expires. Do not blindly retry non-idempotent commands. Unrelated enrollment and chat keep their normal success responses. Existing old streams may continue while LiveKit is unreachable. The service retries cleanup every five seconds and after commands that enqueue it; both queues survive restart. Recovery returns its replacement credential with `mediaRetirementPending:true` when its own cleanup remains pending, so the caller does not lose access. Cleanup waits also cover tasks enqueued while another drain finishes. Listen for state epochs and leave old rooms immediately even if cleanup is pending.

Protocol references: [LiveKit grants](https://docs.livekit.io/frontends/reference/tokens-grants/) and [RoomService HTTP API](https://docs.livekit.io/reference/other/roomservice-api/).

## Storage and operations

Versioned JSON snapshots are committed serially using copy-on-write, a synced temporary file and atomic rename. Reads share a deeply frozen snapshot; session hashes use an in-memory index rebuilt on commit. A failed write/rename leaves in-memory state unchanged. Stale temporary files are removed and recreated exclusively with private permissions. POSIX commits also sync the containing directory; a failure after rename logs a durability warning and publishes the already committed state. Windows cannot use this directory-sync path. The file lock prevents two writers using the same path. Stop the service before backups/restores. Startup rejects corrupt/incompatible snapshots instead of replacing them.

An operator can recover shared capacity by stopping the service and removing an unused/abusive team, including its channels, messages and bases:

```powershell
node --import tsx services/comms/index.ts --remove-team <team-id>
```

Use the same `COMMS_DATA_FILE` as the service. This local command acquires the writer lock and never bypasses validation or exposes an HTTP admin credential. Room retirement remains durable and runs on the next service startup. Back up before deliberately deleting a team.

After a hard crash, confirm the old process is stopped before manually deleting its `<data-file>.lock`; never remove a live writer's lock. Snapshot files contain private chat/base data and recovery/session hashes: restrict access and protect backups. POSIX modes are requested, but Windows deployments must enforce appropriate directory ACLs. This storage is single-process and bounded; scale-out requires a transactional shared store and coordinated room generations, which are outside this milestone.

## Verification

```powershell
pnpm comms:test
pnpm comms:typecheck
```

Direct equivalents:

```powershell
node --import tsx --test services/comms/*.test.ts
node node_modules/typescript/bin/tsc -p services/comms/tsconfig.json
node node_modules/eslint/bin/eslint.js services/comms --ext .ts,.cjs --max-warnings 0
```

The integration tests use real HTTP/WebSocket clients. Media tests independently verify JWT signatures/grants and exercise a local HTTP implementation of LiveKit's room-deletion contract. They do not prove compatibility with a running LiveKit deployment, actual microphone/video quality, browser process isolation or game frame-time impact. Those require the later isolated-client and deployment milestone.

# Standalone communications backend

Approved in chat: “correct do all that.” This document records the approved backend slice and implementation decisions.

## Intent and scope

Run a small backend in its own Node process to power guest sessions, persistent teams, join requests, invitations, owner/officer/member roles, kicks/bans, public/private text channels, authorized LiveKit audio/video rooms, shared base markers, presence and reconnects. Players need no additional account. Guest names are explicitly unverified Minecraft identities.

The game sends only commands and occasional state updates to a future isolated communication client. Microphone/camera capture, decoding, playback, quality adaptation and video tiles belong to that client and the browser media stack, never this backend or the game's frame loop. Overlay, gateway and client-process isolation are deferred as requested. A backend process alone does not prove browser process isolation.

## Approaches

- Extend the game proxy: fewer processes, but couples communication deployment and lifecycle to gameplay.
- Standalone control service plus LiveKit: chosen by the user; independently deployable, with existing client compatibility.
- Full custom media service: unnecessary transport/codec work and operational risk.

Use existing Express and ws dependencies and Node crypto/filesystem APIs; add no framework, CLI or dependency. LiveKit JWT generation is a fixed HS256 signing operation for outbound server grants, not a general token verification implementation. LiveKit remains the verifier. Use its documented Twirp HTTP API for room retirement.

## Contracts and constraints

- One configured server community per service instance. Node 22+, TypeScript, existing Express/ws; independent launch command and scoped typecheck/tests.
- Guests receive a random 256-bit bearer credential once; persist only its SHA-256 hash and a 30-day expiry. Bearer credentials authorize the hub identity, not a Minecraft account. Authentication is required on every protected request; sessions may be revoked.
- Team creation supports open, request and invitation policies. Managers handle invitations/requests and team channels/bases. Officers cannot remove/demote officers or the owner. Only owners transfer ownership, promote officers or delete teams. Owners transfer or delete before leaving.
- Private data is authorized on the server for reads, writes and every WebSocket delivery. Officer-only bases never appear in member views. Membership removal immediately revokes backend access.
- Default public lobby and one general channel per team, plus manager-created private channels. Store bounded text history (200/channel); idempotency keys prevent duplicate retried messages within retained history.
- WebSockets authenticate in their first frame, never URL query credentials, then receive presence/state invalidations and authorized messages. Reconnect clients fetch authoritative state/history. HTTP is the mutation interface; clients render chat as text.
- Persist versioned JSON snapshots using serialized copy-on-write transactions, synced temporary writes and atomic rename. A failed write must not publish or mutate in-memory state. A process lock prevents multiple writers. Invalid or incompatible data fails startup; never silently reset it.
- Short-lived LiveKit grants contain an opaque identity and exactly one authorized room, microphone/camera permission and no admin/data-publishing grant. Return audio-first policy metadata to the future media client; do not claim actual adaptation is implemented here.
- On removal, leave, session revocation, team deletion or channel deletion, retire affected room generations. Persist retirement before deleting old LiveKit rooms; all legitimate clients rejoin new room names. Cached tokens can at most recreate old generations. Retry failed cleanup and block new media credentials while retirement remains pending. Report cleanup failure explicitly; an unreachable media server can keep existing old streams alive until contacted.
- Explicit browser-origin allowlist, bounded input/history/collections/socket queues and rate limits. Bind loopback by default; TLS and a configured origin allowlist are required for remote browser deployment. Do not trust forwarded IP headers automatically.
- No recording, arbitrary-server identity proof, Minecraft plugin, in-game UI or measured media-performance claim in this backend milestone.

## Acceptance

Real HTTP/WebSocket tests cover concurrent users, private-room denial, role escalation attempts, invites/requests, kicks/bans, private markers, chat history/idempotency, restart persistence and session revocation. Media contract tests independently verify signatures/grants and simulate the documented HTTP room API, including failed retirement/retry. Storage tests exercise lock exclusion, incompatible data, failed commits and concurrent writes.

Independent Claude Code review must identify its reviewed commit, reconcile findings and explicitly sign acceptance or rejection. Preserve the review transcript and both agents' sign-offs; do not imply a human or cryptographic signature. No merge into main without the milestone gate.

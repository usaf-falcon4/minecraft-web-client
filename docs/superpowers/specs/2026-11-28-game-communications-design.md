<!-- project-order:start -->
> **PROJECT HANDOFF — P5 — Communications**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# In-game teams, chat, voice and video: design specification

**Status:** Researched design for user review. Documentation only; no implementation is authorized by this document or its AI review signatures.

**Date:** 2026-11-28, America/Los_Angeles. **Repository baseline inspected:** `1eb87c5f517132df66d83806299649cef73e3aa2`.

**Companion:** [Implementation plan](../plans/2026-11-28-game-communications.md). **Research:** [Source ledger](../../communications/RESEARCH.md). **Independent reconciliation:** [Design agreement](../../reviews/game-communications/agreement.md).

## 1. Intent and priorities

Add realtime social communication to the Minecraft web client without making its game loop responsible for media processing. Players can talk nearby, talk privately with a team, message the server/community or a private channel, share team base markers, and optionally see small video tiles while playing. Players should not need another platform account. A server/community owner may configure or sign in to the hosting service.

The user's priority order is explicit:

1. Keep new communication workloads off the game's main JavaScript thread; prefer a separate client process where the deployment can support it.
2. Preserve usable speech and gameplay when bandwidth or device capacity is poor. Degrade media quality automatically and recover gradually.
3. Start with a small independently running backend, without forcing the later overlay, embedded panel, companion window or gateway decision.
4. Deliver teams and private/public text with authorized voice. Add optional video through the same architecture.
5. Keep communication controls compact, hideable and available through a button and commands.

This specification covers the complete product and a phased delivery path. A backend milestone alone cannot satisfy the primary client-isolation or adaptive-media requirements.

## 2. Requirement inventory

| ID | Requirement | Delivery gate |
|---|---|---|
| R01 | New media capture/control/playback, video tiles and quality policy have an execution owner separate from the game thread | M0, M3 |
| R02 | Small standalone control backend, independently deployable and restartable | M1–M2 |
| R03 | Guest access without another account; owner administration; explicit guest/verified identity distinction | M1, M6 |
| R04 | Create/edit teams; open, request and invitation membership; approve/reject; leave, kick, ban; owner/officer/member roles | M1 |
| R05 | Public text to the Minecraft server and clearly distinct community/private text | M2, M4 |
| R06 | Server-enforced private text/media access, safe reconnect and membership removal | M2–M3 |
| R07 | Team bases with server/world/dimension scope and controlled coordinate visibility | M2, M4 |
| R08 | Proximity and distance-independent team voice, PTT, device selection, local mute/volume, speaking indicators | M3 |
| R09 | Optional microphone plus camera, per-person video suppression, self-preview and camera-off controls | M5 |
| R10 | Small resizable/pinnable video tiles, team/channel filters, persistent strip or slide-out drawer | M4–M5 |
| R11 | Automatic audio-first quality adaptation, hidden-track savings, explicit manual ceilings | M5 |
| R12 | Migrate existing proximity voice rather than leave a second media client in the game page | M3 |
| R13 | Thin versioned bridge with bounded messages, fail-safe PTT and no private-to-public fallback | M0, M3–M4 |
| R14 | Self-hosted/LAN operation without mandatory public identity, signaling or media services | M6 |
| R15 | Observable limits, moderation, recovery, retention, failure handling and deployment costs | M1–M6 |
| R16 | Independent Claude/Codex design reconciliation now; milestone implementation review later | Documentation, every future milestone |

## 3. Current code and reusable entry points

Source inspection is evidence of existing structure, not proof of deployed behavior. No live-call, game-performance or browser-isolation experiment is claimed by this research.

| Existing surface | Observed behavior | Consequence |
|---|---|---|
| `src/voice/voiceChat.ts:150,208,267` | LiveKit room, lazy microphone capture, PTT, nearby subscription reconciliation, local mute/volume and indicators | Reuse behavior and migrate media ownership |
| Same file, lines 276–277 | `adaptiveStream` and `dynacast` explicitly disabled | Video must enable/verify appropriate adaptation |
| `src/voice/voiceSpatializer.ts:30,56,75,165,181` | Reads game globals, uses renderer audio listener, updates positions with game-page rAF | Cannot simply relocate unchanged; replace with serializable position input and an independently owned audio graph |
| `src/customChannels.ts:680` | `minecraft-web-client:voice-chat` receives availability/config/nearby information | Existing server discovery adapter can feed the new control model |
| `src/customChannels.ts:161` | Waypoint add/delete channels already exist | Reuse renderer-facing presentation after authorization |
| `src/controls.ts:100` | Mic toggle, backquote PTT and V voice menu bindings | Preserve rebindability, touch controls and discoverability |
| `src/react/ChatProvider.tsx:186,213`, `src/builtinCommands.ts:157` | Client commands can be intercepted before normal Minecraft chat transmission | Add bounded command dispatch with collision handling |
| `server.js:63–64` | Production COOP `same-origin` and COEP `require-corp` | Embedded/popup design must test these headers; preserve renderer isolation requirements |
| `src/utils.ts:10` | Fullscreen targets the document element | Test overlay focus/pointer lock under the actual entry point |
| `package.json` | Existing `livekit-client ^2.22.0`, Express, ws; pnpm 10; repository Node floor 22 | Reuse these; independently vet any new package/runtime floor |

The inspected repository contains the client side of the voice custom channel. Its authoritative provider/token issuer must be located or supplied; its existence and authorization properties cannot be assumed from the client code.

## 4. Approaches and recommendation

| Option | Advantages | Costs / fit |
|---|---|---|
| **Standalone control service plus LiveKit SFU** | Existing SDK integration; custom UI; self-hosting; selective media forwarding | Operate identity/control store, TLS, SFU and TURN; recommended direction |
| Jitsi deployment or embed | Fast route to a conventional meeting UI; guest joining available | Team/world authorization, compact UI and isolation still need custom integration; public room creator login required |
| mediasoup plus custom signaling | Deep media control | More signaling, lifecycle and operational work than this client currently needs |
| Direct browser mesh | Useful for very small experiments | Each sender's upload grows with recipients; still needs signaling/NAT traversal; unsuitable as the default group-video design |
| Voice/video through Minecraft packets or control WebSocket | Single apparent route | Adds latency/queue coupling and requires recreating a media pipeline; rejected |

LiveKit's server is open source under Apache-2.0. Software licensing does not provide free servers or unlimited bandwidth. Cloud hosting is optional; no player vendor account is required when our backend issues scoped guest credentials. Pricing and allowances must be rechecked before hosting decisions. [S01–S05]

**Chosen direction from the conversation:** small standalone backend, independent media service, separate communication client. **Deferred presentation choice:** embedded overlay, external callout/window or paired gateway. **Not yet approved:** a specific new dependency, hosting bill, native companion or production rollout.

## 5. Execution and process boundaries

### 5.1 Ownership

```mermaid
flowchart LR
  G[Game page: gameplay + thin controls] <-->|Versioned bounded bridge| C[Communication surface: UI + media ownership]
  C <-->|Authenticated commands / events| B[Standalone control backend]
  B <--> D[Transactional persistent store]
  B -->|Scoped credentials / room lifecycle| S[LiveKit SFU and TURN]
  C <-->|WebRTC audio / video| S
  P[Optional trusted game plugin or proxy] <-->|Identity / world authority| B
```

The communication surface owns its LiveKit client, microphone/camera permission flow, capture tracks, audio graph, video DOM, team UI, chat history, roster, media statistics and quality policy. Never send raw audio samples, video frames, MediaStreams or SDK objects through the game bridge.

The game retains ordinary Minecraft text/network behavior and a thin new adapter: command entry, panel shell placement, keyboard/touch input, occasional pose/world messages, low-rate speaking indicators and permitted base waypoints. It does not await communication for rendering or gameplay. Large chat lists, media meters and team state parsing/rendering stay in the communication surface.

Browser media implementations perform codec/transport work internally. An AudioWorklet is appropriate for actual custom DSP; a dedicated Worker may handle costly control processing or supported encoded-frame transforms. Neither is a blanket replacement for Window-exposed capture/connection/UI APIs, and neither guarantees another OS process. Do not add custom processing solely to claim worker usage. [S06–S08]

### 5.2 Isolation claims and support policy

- Different origin, subdomain or port does not establish another client process or game-independent event loop.
- A cross-site frame is a promising desktop Chromium option; process behavior and actual stall independence must be measured on each supported browser/platform. Site isolation and cross-origin isolation are different mechanisms. [S09]
- A separate window is another candidate, subject to popup rules, opener/COOP behavior, storage boundaries and mobile background suspension. A `noopener` design needs a different pairing channel because the direct opener reference may be absent.
- A native companion is the fallback if a later product decision requires an OS-process guarantee everywhere. It is not silently introduced into a browser-only product.
- Unsupported platforms may use a separately paired communication device/window if verified, or disable the feature with a clear explanation. Never silently run the new media client on the game thread.
- Even separate processes share CPU, GPU, memory, audio devices and network. The claim is execution/lifecycle isolation plus measured impact, not zero resource contention or a dedicated core.

**Planning default for the user's priority:** off-game-thread media ownership is mandatory; separate OS process is preferred and reported per environment. A universal OS-process guarantee remains a release decision, not an assumed browser capability. A stricter interpretation requires revising the deployment scope before implementation.

Enable media only for browser/platform/deployment-topology combinations on the M0-tested support list. That list includes actual communication/game sites, HTTPS/certificate arrangement, pairing route and foreground/background conditions. Identify the combination using deployment configuration, browser feature/version checks and any M0-approved startup probe; do not claim JavaScript can reliably inspect its OS process. Unknown combinations stay disabled or use an already verified companion route. An embedded cross-site design may require two distinct sites in the real internet and LAN topology; a different port or subdomain is insufficient.

Migration policy default: once the unified feature is enabled after M3 acceptance, legacy game-page microphone/LiveKit ownership is disabled everywhere, including unsupported environments. Unsupported users retain gameplay/native text and the verified companion option, not an automatic return to old voice. M0 must make this user-visible compatibility change explicit before M3 implementation. Preserving legacy voice as a labeled opt-in would be a separate product decision that relaxes the isolation requirement; it is not the default in this plan.

### 5.3 Early feasibility gate

Once implementation is separately authorized, test candidate communication surfaces before freezing the bridge or media UI. M0 must include real mic/audio, an actual remote participant, game-thread stalls, PTT release, camera playback, secure contexts, fullscreen/pointer lock, production headers, blocked permissions, browser storage eviction and background behavior. A separate backend can be developed first or in parallel after its own authorization, but cannot settle this gate by itself.

## 6. Backend, media service and storage

Use an independently launched Node/TypeScript service, separate port, explicit browser-origin allowlist and authenticated HTTP commands plus WebSocket events. Reuse installed Express/ws. A gateway can later route these connections without changing domain authorization.

Recommended initial persistence is a transactional SQLite store with foreign keys, migrations, explicit indexes and an outbox for durable events/media retirement. Prefer an appropriate built-in Node SQLite API on a deliberately pinned backend runtime if its actual version/stability/support is acceptable; otherwise vet an adapter before installation. The repository's Node 22 minimum does not imply all later Node SQLite APIs are present. Do not silently substitute the premature JSON prototype or a memory-only store. [S20]

This is a single-community, single-control-writer deployment initially. Scope all records by stable `communityId`; server/world contexts are independent identifiers. Reserve an adapter boundary for future scale-out, but do not add Redis/Kubernetes or multi-region machinery initially. Sync database operations may be acceptable in the separate backend at this scale; measure event-loop stalls and move storage work if necessary. This does not move work onto the game thread.

Persist before broadcasting success/events. Membership mutation, permission version, affected media epochs, audit record and retirement outbox must commit together. Transactions roll back entirely on storage failure. Never emit private data or a success response for an uncommitted operation. Crash/restart preserves identities, membership, message IDs, moderation and pending cleanup. Corrupt/incompatible data fails startup explicitly; backups and restore must be tested.

Initial service limits, all configurable downward and measured before release: 64 connected users, 128 control sockets total, four devices/sockets per identity, 100 teams, 10 channels/team, 50 bases/team, 2,000 characters/message, 16 KiB command bodies, 256 KiB maximum queued control bytes/socket, and paginated state/history (default 50, maximum 100 rows). Do not send complete history/private team state on every presence change. Apply per-identity and unauthenticated per-IP budgets; document proxy/NAT effects rather than blindly trusting forwarded headers.

## 7. Identity, guest access and administration

### 7.1 Identity assurance

| Mode | What it proves | What it cannot prove |
|---|---|---|
| Guest hub identity | Possession of a device/recovery credential | Minecraft UUID/name, game position or server privileges |
| Trusted server/proxy identity | Fresh binding to that server's authenticated session and configured world context | Rights on another server; safe global correlation by display name |
| Operator | Explicit administration of this communication deployment | Automatic authority over an unrelated Minecraft server |

Use opaque IDs; display names never authorize access or index another player's position/mute settings. Preserve `assurance: guest|server-verified` and issuer/scope in contracts. Guests can participate without a signup screen. A future trusted plugin/proxy improves assurance but is not mandatory for external parties on arbitrary servers.

Browser identity must not depend on third-party-frame storage always being available. M0 selects a working top-level enrollment/pairing approach. Store long-lived identity/recovery credentials only in the communication surface's authority boundary; the game receives a short-lived pairing capability, not media/API secrets.

Proposed session policy: 30-minute bearer sessions, a renewable device credential with 30-day inactivity expiry, explicit per-device revoke/renew, secure exported recovery codes and a local/operator recovery procedure for lost ownership. Long-lived credentials are hashed at rest, never logged, never put in URLs, and cannot be used as Minecraft account proof. Recovery rotates sessions and media authority; audit it and notify active devices. Operators must not silently read or impersonate private teams through a hidden support bypass.

Server operators authenticate through their deployment's existing protected admin boundary or an explicitly vetted admin mechanism. A local-only recovery tool may require OS access. Do not expose an unauthenticated public recovery/admin endpoint. Ban evasion is a known guest limitation: invitation/approval and enrollment controls provide stronger barriers than guest-name bans.

Initial enrollment is invite-code-only, configured by a host-local operator tool under OS account access. Codes are expiring, bounded-use and hashed at rest. An operator may explicitly enable open guest enrollment with rate limits and abuse reporting. Initial operator commands require host-local access; a remote admin UI is deferred until its authentication boundary is separately approved. Guest joining still has no vendor-account/signup requirement.

### 7.2 Core records

`Community`, `User`, `DeviceCredential`, `Session`, `GameContext`, `Team`, `Membership`, `Invitation`, `JoinRequest`, `Channel`, `Message`, `BaseMarker`, `RoomEpoch`, `MediaLease`, `Pairing`, `AuditEvent`, `OutboxEvent`.

- A `GameContext` includes opaque `serverId`, `worldId`, `dimensionId`, assurance and server-session nonce. A raw address or save label alone is insufficient scope.
- A team belongs to a community and may select permitted game contexts. A base always belongs to a team plus exact server/world/dimension context.
- A media room has an opaque channel ID and generation. A message has stable ID, server timestamp and sender-scoped idempotency key.
- Names are normalized for comparison and bounded for display; unique IDs and relational constraints handle identity. Base coordinates are finite and range-checked.

### 7.3 Context issuance and authority without a plugin

An officer/operator registers a game context in the backend, which assigns opaque server/world IDs and a dimension namespace. Without a trusted integration, the player explicitly links the current game connection to that context in the communication surface; this binding has `contextAssurance: user-asserted`. A connection/world change clears it until re-established or matched to a stored, explicitly confirmed mapping; ambiguous matches remain unlinked. A server address can be a discovery hint, never an authentication credential.

For user-asserted contexts, team membership is the privacy boundary; context filtering prevents accidental cross-world display/routing but cannot prove a malicious member's actual location. Wrong-world denial against a malicious client is guaranteed only for `server-verified` contexts. Trusted issuer configuration and a provider adapter must verify fresh subject/context/connection attestations before that assurance may be emitted. Task 6.2 owns the optional trusted integration; no earlier guest milestone may claim it.

Task 0.0 inventories the existing legacy voice provider. The default unified design does not accept or forward legacy media credentials from the game page: it consumes non-secret capability metadata or explicitly re-enrolls through the new backend. A compatible trusted provider must exchange a fresh attestation directly with the backend/surface. An unknown provider is unsupported for verified legacy migration; it does not block clearly labeled guest team calls. No media-secret exception is silently introduced into the game bridge.

## 8. Teams, permissions and channels

Team states: active, archived/deleted. Join policy: open, request, invite. Request states: pending, accepted, rejected, canceled, expired. Invitations are revocable, expiring, optionally bound to an existing subject, single-use where represented by a join code, and never grant officer/owner implicitly.

| Action | Member | Officer | Owner | Operator |
|---|---|---|---|---|
| Read team/member channels and member-visible bases | Yes | Yes | Yes | Only if separately granted membership |
| Send permitted team messages / use media | Yes unless muted | Yes unless muted | Yes unless globally restricted | Only within explicit access |
| Invite, review requests, edit team description/name/policy | No | Yes | Yes | Administrative suspension only |
| Create/edit/delete team channels and bases | No | Yes | Yes | No hidden private-data bypass |
| View officer-only bases | No | Yes | Yes | Only explicit access |
| Kick/ban ordinary members | No | Yes | Yes | Community moderation policy |
| Remove officers; promote/demote; transfer ownership; unban | No | No | Yes | Audited recovery/suspension |
| Leave team | Yes | Yes | Transfer ownership or delete first | N/A |
| Delete/archive team | No | No | Yes | Audited suspension/delete policy |
| Report abuse / locally mute or hide media | Yes | Yes | Yes | Review reports under retention policy |
| Force-mute/restrict ordinary-member publication in a team | No | Yes | Yes | Audited community restriction |
| Force-mute/restrict officers or suspend community access | No | No | Owner within team | Audited community restriction |
| Enable server-wide voice/enrollment policy | No | No | Only if also operator | Yes, initially through host-local tooling |

At least one owner exists for every active team; enforce this transactionally under simultaneous changes. A kick removes current access; a ban also blocks future enrollment of that hub subject until unbanned. Requests and invitations are cleared consistently on membership changes. Permission checks apply to reads, mutations, history, live fanout, base waypoints and media grants.

M1 provides General and named-channel backend commands; M4 adds the channel-management UI. All team members share access initially. Do not imply channel-specific secret subgroups without a separate ACL model. Custom roles, per-channel ACLs and alliance channels are later extensions, not hidden MVP assumptions.

## 9. Text and command routing

Three distinct destinations must remain obvious:

1. **Server:** normal Minecraft text, using existing server behavior; reaches ordinary server players subject to that server's rules.
2. **Community:** backend public channel for connected compatible clients; does not reach unmodified Java clients automatically.
3. **Team/channel:** backend authorized private text; never sent as ordinary server chat on failure.

Ordinary typing defaults to Server. Selecting a team destination is explicit and visibly labeled; reopening chat preserves the shown destination. Commands may originate from the game as bounded strings, but full team/chat UI runs in the communication surface. Rate-limit typing indicators and avoid transmitting draft text.

Proposed command vocabulary:

| Command | Meaning |
|---|---|
| `/comms` | Open/close communication drawer |
| `/comms team create <name>` | Create a team |
| `/comms team join <team>` | Join or request according to policy |
| `/comms team invite <player>` | Invite an existing hub subject |
| `/comms team requests`, `approve`, `reject` | Review requests |
| `/comms team edit`, `kick`, `ban`, `leave` | Management actions through the same authorized backend commands |
| `/comms team base add <label>` | Create a marker using the explicitly selected current game context |
| `/comms chat team <text>` | Send private team text |
| `/comms voice nearby|team|channel|server` | Select an authorized transmit destination; server-wide voice is opt-in/moderated |
| `/comms video on|off`, `/comms panel show|hide|pin` | Media/presentation controls |

`/team` is a desired convenience alias, enabled only through capability/command negotiation because Minecraft servers may already own it. Do not hijack server commands silently. A private command that fails recognition/authentication must show an error locally and must not fall through to `bot.chat`.

Reliable message delivery uses persisted IDs, a sender/channel-scoped `clientMessageId`, server acknowledgments and cursor replay after reconnect. Specify bounded idempotency retention independently from visible history; default seven days for text history and 24 hours for accepted command keys, with configurable privacy retention. Deduplicate optimistic/live/replayed delivery. A cursor older than retention returns an explicit resync result; do not silently claim complete history. History access after removal is denied even if the client knows old channel IDs. [S15]

## 10. Voice, existing proximity migration and fail-safe input

Migrate existing voice behavior to the communication surface: lazy mic permission, listen-only joining, PTT, device switching, local per-person mute/volume, master volume, speaking indicators and reconnect. The migrated spatializer owns its own audio listener/graph; consume latest player/listener poses from the bridge, not `bot`, `appViewer`, THREE scene nodes or the game rAF loop.

Team/channel voice is distance-independent. Nearby voice uses trusted server proximity membership when available, plus spatial presentation. On arbitrary servers, client-supplied positions are best effort and must not be advertised as privacy enforcement. Camera publication is opt-in and independent of microphone consent.

Initial bound: at most one proximity room plus one selected team/channel room per client; video in at most one room. One capture owner and one active transmit destination. Do not accidentally publish the microphone to both rooms or double-play the same speaker. A user may listen to nearby audio while transmitting to a team only if this state is supported and explicitly indicated. Server-wide voice requires owner enablement and moderation; it is not the default join behavior.

Server-wide voice occupies the selected team/channel slot; it is not a third connection. Video publishes only in that selected slot. Changing selected channel/transmit destination stops camera and open mic before switching and requires re-enabling them through the communication surface. It never silently carries a private camera/open mic into a public destination.

Use an opaque per-media-session participant identity, mapped server-side to hub user/device/channel; do not reuse the hub user ID as every device's LiveKit identity. LiveKit identities are unique within a room. Initially four control devices may be connected but only one device per user may hold an active media lease, covering its at-most-two rooms; takeover requires confirmation and invalidates the previous device's media authority. Membership/device/community revocation covers every affected media-session identity. [S24]

Proximity entry requires current community access, explicit opt-in, a linked context and a media lease. In verified mode a fresh trusted game-session attestation is additionally required. In guest mode the cohort/context is user-asserted and proximity is presentation, not privacy. A `ParticipantBinding` joins media-session identity to hub user, connection nonce, context, entity ID, issuer and assurance; display names are never its authority key. Trusted providers supply bindings; guests explicitly confirm a local entity-to-hub-peer association in the surface. Unknown/ambiguous associations are not spatially audible. Unverified associations never inherit another player's settings or claim verified position.

The game supplies one local listener pose and bounded remote entity observations from its current connection, including unbound candidates. Select the nearest 32 by finite distance to the listener, with entity ID as a deterministic tie-breaker; unknown/invalid poses are excluded and unbound candidates remain inaudible until confirmed; backend/provider events supply the authorized cohort and bindings. Maximum remote proximity cohort is initially 32, with pose updates capped at 10 Hz and latest-value replacement. A trusted nearby list improves accuracy, but unless the selected SFU demonstrably enforces recipient restrictions, range attenuation/list filtering remains presentation rather than a confidentiality claim.

PTT requires prior in-surface microphone arming/permission and a selected destination. Use distinct `ptt.press {pressId}`, `ptt.renew {pressId,seq}` and `ptt.release {pressId}` messages. Only a fresh press may open a lease; renewals cannot. Released/expired press IDs remain dead for the bridge session, using a bounded monotonically increasing press counter/high-water mark. Renew at no more than 10 Hz; expire transmission after **750 ms** without a valid renewal. Press/release are not dropped by the renewal coalescer/rate limit. Blur/pause/disconnect release immediately when possible.

The surface issues short-lived challenges; a PTT press/renewal must echo a current challenge whose receiver-measured age is at most 250 ms. This bounds freshness without trusting synchronized sender clocks. Direct/relay routes never durably queue, replay or retry PTT; stale challenges and old session/bridge sequences are rejected. A route that cannot meet this provisional age budget does not support game-origin PTT and uses independent surface controls instead. Delayed input after expiry cannot reopen the old press; a fresh physical press is required. Validate challenge/lease timing in M0/M3 rather than claiming browser timer guarantees.

Open-mic is an explicit mode controlled inside the independent communication UI. It is never enabled by a delayed PTT message, never automatically restored after permissions failure, and always has an independently operable mute control. Control authority/lease loss, active identity change and game disconnection trigger the fail-closed policy below. Local audio gain/mute must operate without waiting for backend acknowledgment; moderation still enforces publishing/access at the server where supported.

## 11. Video presentation and user control

Default is audio-only. Camera starts only through an explicit user action in a valid permission context. Video tiles, their playback elements, layout and metering are rendered by the communication surface. The game may place/resize its outer shell, not re-render remote video frames as game textures or canvas copies.

Presentation modes: closed (compact mic/camera/destination indicator remains), slide-out drawer, or pinned compact strip. Desktop initially shows up to four videos; mobile default is one. Choose small/medium/large tile presets, one pinned participant, active-speaker ordering and team/current-channel filters. Keep manual pinning stable when speakers change. A filter changes what is displayed/received; it never silently changes the transmit destination or privacy authorization.

| Control | Required behavior |
|---|---|
| Hide self-preview | Hide local preview only; clearly state camera may still be sent |
| Camera off | Stop publication and release capture promptly; no automatic re-enable |
| Hide another person's video | Stop receiving that video locally; their audio remains unless separately muted |
| Hide drawer/strip | Stop hidden video subscriptions; preserve audio and visible capture status |
| Disable incoming video | Audio-only receiving, independently of outgoing camera choice |
| Leave channel/call | Stop its media, unsubscribe and clear state; no lingering microphone capture |

Respect pointer lock, keyboard navigation, Escape, focus restoration, touch safe areas, captions/tooltips for icon controls, accessible names and reduced motion. Opening a panel must not trap game input; closing it must not accidentally trigger an action in the game. Show permission denial, blocked playback, reconnect, moderation and quality fallback states without repeatedly prompting.

No native picture-in-picture, desktop overlays or draggable multi-window support is promised until the surface feasibility decision. Google Meet-like tiles describe information layout, not a requirement to import an entire meeting application.

## 12. Adaptive media and compact data

Use browser/LiveKit congestion control rather than a competing packet scheduler. Add application policy for capture/publish limits, receiver subscriptions, visible tile layers and CPU pressure. Sampling and decisions run in the communication surface, never the game frame loop. Distinguish uplink, downlink and decode/encode pressure; poor receiving bandwidth does not alone justify turning off an otherwise healthy outgoing camera. [S10–S12]

Candidate presets, not measured network guarantees:

| Preset | Audio | Video publishing ceiling | Receiving policy |
|---|---|---|---|
| Audio only | Mono Opus target 24 kbps; DTX; retain appropriate loss protection | Off | No video subscriptions |
| Data saver | Same speech-first policy | 320×180, 10 fps, target ceiling 150 kbps | One small tile |
| Balanced default | Same | 640×360, 15 fps, target ceiling 400 kbps | Up to four visible tiles; mobile one |
| Enlarged view | Same | Up to 1280×720, 24 fps, ceiling 1 Mbps only when requested and capacity allows | One enlarged participant; rest low/paused |

Expose Auto plus maximum-quality/data-saver/audio-only controls. User selection is a ceiling, not permission to ignore congestion. Bitrates exclude transport overhead, loss recovery and additional encoding layers. Prefer baseline VP8/H.264 according to device capability and measurement; do not mandate AV1 software encoding on weak devices. Start with at most two simulcast layers where helpful. SVC/AV1 is a later measured option, not a prerequisite. [S11]

Proposed controller behavior:

- Sample available stats at 1 Hz and visible tile state on actual layout changes. Use loss, jitter/RTT, available bitrate where exposed, encode/decode time/frame drops and supported quality-limitation reasons. Missing stats yield conservative behavior, not fabricated zeros. [S12]
- Degrade after two consecutive poor samples or immediately on a sustained audio-loss/transport failure: reduce receiver tile count/layers for downlink/decode pressure; reduce outgoing resolution/fps/layers for uplink/encode pressure. If speech remains threatened, use audio-only in the affected direction.
- Upgrade one step only after 15 healthy seconds; hold at least 10 seconds between upgrades. These hysteresis values are proposed validation settings, not claimed browser behavior.
- Hidden or locally blocked video receives no frames. Use LiveKit's attachment-aware adaptive API correctly and verify bytes/decoded frames actually fall; CSS hiding alone is not proof. Dynacast saves unused publisher layers, not all possible client work. [S10–S11]
- Keep small team audio subscriptions warm to avoid clipping first syllables; constrain large public/proximity sets through authorization/range and an explicit speaker policy. Do not silently drop ordinary team speakers merely because someone else becomes active.
- Avoid extra compression around compressed media. For control data, start with small JSON envelopes, deltas, pagination and coalescing; only choose binary encoding after measured savings justify complexity. Persisted chat uses reliable delivery; pose updates are latest-value-wins.

The browser cannot guarantee game-versus-media network priority. Control offered here is bounding media load and reducing it under pressure. Custom denoisers, backgrounds, raw-frame processing and recording are out of the initial scope.

An enlarged viewer requests only layers already allowed/published by the sender. A receiver request cannot raise another player's capture ceiling or turn their camera on; 720p is available only when that publisher explicitly permits it. If detailed stats are absent, start at Data saver with a small receiving tile set and use available SDK connection quality, bytes/frame progress and playback health; do not equate unavailable fields to permanent audio-only. Actual repeated media/audio failure still triggers the safe fallback. Apply the speech preset/DTX when audio ships in M3, not only when video arrives.

## 13. Private media access and revocation

Never treat a client subscription filter as authorization. The backend decides channel access and emits short-lived room-specific grants with opaque subject/room IDs, microphone/camera sources as permitted, no room administration and no client data publishing by default. Media authorization must match text/world policy and be rechecked on reconnect. Use vetted LiveKit server mechanisms rather than casually inventing token verification. [S13]

Self-hosted LiveKit does not automatically invalidate cached tokens when a participant is removed. Token expiry alone also does not forcibly end a live session. [S13]

Required generation protocol:

1. In one transaction, remove access, advance affected channel generations, record current membership/version and append old-room retirement work plus authorized events.
2. Notify legitimate clients to leave old rooms immediately. Establish explicitly named replacement rooms, then issue new grants only to current authorized members. **Do not globally block the replacement generation merely because deletion of the old one is pending.**
3. Delete/disconnect retired rooms through authenticated RoomService calls; retry durably and idempotently. Never reuse a retired room name. Owner-visible removal status distinguishes control revocation from media cleanup completion. [S14]
4. Self-hosting disables room auto-creation and uses backend explicit room creation. The official sample exposes `room.auto_create`. Managed hosting must demonstrate an equivalent setting or an independently verified revocation policy before its private-channel acceptance gate. Do not infer parity from the Cloud product name. [S16]
5. Communication clients require a current control/media authorization lease: proposed five-second renewal and ten-second receiver deadline. On lost authority, stop publishing and leave private media; reconnect requires a fresh authorized snapshot/lease. Report the disruption. This favors privacy over uninterrupted private calls during a control outage.
6. If the media administration API is unreachable, backend revocation still holds, but a malicious removed endpoint may remain in an old room until cleanup. Legitimate clients' epoch/lease handling bounds their continued participation; this is not a promise of instantaneous remote disconnection.

Any reduction of media rights—including force-mute, source restrictions, relevant role demotion, device revoke or community suspension—advances affected generations unless provider tests prove cached/refreshed grants cannot restore the removed right. A force-muted subject may retain a new receive-only grant, with microphone publication absent; local mute is a separate personal setting. Revocation applies to all affected device/media identities.

After idle room closure or SFU restart, the backend may explicitly recreate only the database's current active generation after rechecking current rights. Reconciliation never recreates retired names or replays obsolete outbox create work. Test the provider's idle/restart behavior and deduplicate concurrent room creation. [S25]

For managed Cloud, test its documented revocation windows and token refresh behavior using the chosen SDK/server versions. Room creation policy, token lifetime and replay tests are release prerequisites. A provider that cannot demonstrate the required boundary remains unsupported for private media. Initial access-token target is two minutes; renew through current authorization rather than assuming expiration stops active streams.

## 14. Bases, privacy and moderation

Base markers require `teamId`, `serverId`, `worldId`, `dimensionId`, label, finite coordinates, creator and visibility (`members` or `officers`). Teams may have multiple markers. Only authorized contexts render markers; switching worlds removes the previous set before loading the next. Preserve explicit opt-in for any live position sharing; do not automatically expose a team's base or track members globally.

Local mute/volume and local video suppression are personal choices. Moderator force-mute, removal and publication restrictions are backend/SFU controls and visibly distinct. Default private channels and invitation/request teams reduce anonymous abuse. Operators need suspend/enrollment limits, abuse reporting and audit metadata, without assuming recordings are available.

Transport encryption is mandatory; end-to-end media encryption is a separate future choice requiring key distribution/rotation, browser testing and moderation tradeoff decisions. Do not advertise E2EE merely because WebRTC is encrypted. No audio/video recording is enabled by default. Logs exclude session/recovery/media tokens, message bodies and base coordinates; retain only necessary audit metadata under an explicit operator retention policy. [S17]

Private initially means inaccessible to unauthorized players, not cryptographically hidden from the operator running the database/media infrastructure. The absence of a private-data bypass in the product UI does not prevent an infrastructure administrator from accessing unencrypted-at-rest text or non-E2EE media. State this boundary plainly in player-facing privacy information.

## 15. Versioned contracts

These are planned contracts, not implemented API claims. Both boundaries carry a protocol version, bounded payload, sender/session identity, message ID/sequence and validated action. Unknown/incompatible major versions fail explicitly. Registration validates duplicate action IDs; unauthorized messages do not reach downstream handlers.

### 15.1 Game ↔ communication surface

| Direction | Message | Bound / behavior |
|---|---|---|
| Game → surface | `context.changed` | server/world/dimension, assurance, connection nonce; discard old-context state first |
| Game → surface | `listener.pose`, `entities.latest` | One local listener and ≤32 remote entity observations, bound or unbound; ≤10 Hz, finite values, connection/context IDs, latest-value-only; stale after 2 s |
| Game → surface | `legacy.discovery` | Bounded non-secret capability/provider hint, never a token; untrusted until configured provider validation |
| Game → surface | `ptt.press`, `ptt.renew`, `ptt.release` | Armed surface only; press ID, challenge and sequence; renewal ≤10 Hz, 250 ms challenge age and 750 ms receiver lease |
| Game → surface | `command.invoke`, `panel.intent` | Maximum 4 KiB; request ID, explicit destination, bounded acknowledgment |
| Game → surface | `game.performanceHint` | At most 1 Hz; coarse frame-time pressure, no media decisions in game |
| Surface → game | `connection.state`, `transmit.state` | Low-rate transitions; persistent mic/camera/destination indication |
| Surface → game | `ptt.challenge` | Only while armed, every 100 ms; bridge-session-bound, latest-value-only, never durably queued. Any issued challenge aged ≤250 ms is valid, even if a newer one is in flight |
| Surface → game | `speakers.delta` | Maximum 5 Hz, bounded relevant IDs; event changes, no audio samples |
| Surface → game | `bases.delta` | Authorized markers for active context only; remove revoked/old-context markers |
| Backend/provider → surface | `proximity.cohort`, `participant.bindings` | Scoped/assured membership and media-to-entity mapping; ≤32 proximity subjects, bounded deltas and authoritative version |

Direct messaging checks exact target origin, message origin and expected source/window/port; perform a fresh nonce handshake before accepting an attached port. An optional backend relay instead uses short-lived, one-use pairing capabilities scoped to that game session and allowed actions. Session/media credentials remain at the communication surface. No blocking RPC on the frame path. Drop obsolete poses/performance hints instead of growing a queue. [S18]

The game is a lower-trust controller on both routes, with the same fixed action allowlist. It cannot grant device permission, arm the first microphone, enable open mic or start the camera. Those require a gesture in the communication surface. `/comms video on` opens that surface's confirmation; destination changes stop ongoing publication before any later re-enable. Kick/ban, invite/approve, role/ownership, deletion and sensitive edits requested through game commands require surface confirmation with the exact target/action. Pairing also requires surface confirmation. The authoritative capture/destination indicator remains inside the surface, even if the game mirrors it.

Only locally typed/bound input dispatches game commands; server chat, server-provided click actions and custom-channel payloads cannot invoke them. The allowlist limits a compromised game controller's privileges; game-origin PTT is permitted only while the user has armed that channel, not as proof that an otherwise compromised game script is trustworthy.

### 15.2 Communication surface ↔ backend

Plan a versioned `/v1` HTTP API for guest/device/session lifecycle, paginated roster/state, team/membership/request/invitation operations, channel/history/messages, base CRUD, authorized media sessions and pairing. Bodies carry idempotency keys for non-idempotent mutations; path scope cannot be overridden by body fields. Errors distinguish unauthenticated, denied, conflict, rate limit, retention resync, incompatible version and temporarily unavailable service.

An authenticated `/v1/events` WebSocket delivers scoped state changes, messages, moderation, media epochs and lease status. Authenticate without putting long-lived secrets in the URL; close unauthenticated sockets on a deadline. Every fanout rechecks current authorization; revoked sockets cannot receive a queued private event. Define event sequence/cursor replay and snapshot resync, connection caps, heartbeat, queue byte/message limits and slow-consumer disconnects before implementation.

The revocation rule concerns unsent application-queue entries and all future enqueue decisions; bytes already authorized and handed to the network before revocation may still arrive and cannot be recalled. The surface discards obsolete-context/authority events and removes their views. This does not promise erasure of previously obtained private data.

Separate `PairingId` from user/session identity. Expire pairing on game disconnect/nonce change; a stale tab cannot control a new session. Reliable state changes have acknowledgments and replay; lossy/coalesced game poses do not enter durable text history.

## 16. Failure behavior

| Failure | Required result |
|---|---|
| Backend unavailable | Native Minecraft chat/gameplay continue; private media stops at lease deadline; show reconnect status |
| SFU unavailable | Team/text remain available; no repeated permission prompts; bounded reconnect backoff |
| Storage commit fails | No success/event for uncommitted mutation; state remains consistent |
| Old room deletion fails | Show pending cleanup; continue a safely authorized new generation where supported; durable retry |
| Guest session expires/revokes | Deny commands/fanout/grants; recovery reauthorizes identity and rotates relevant authority |
| Game thread stalls | Existing receive audio should continue; PTT expires closed; surface mute remains responsive |
| Bridge/control connection stale | Drop obsolete pose/commands, invalidate pairing as appropriate; no automatic public transmission |
| Permissions denied/device unplugged | Clearly show listen-only or selected fallback; release stale tracks; no silent device/camera reactivation |
| No usable video budget | Audio-only in affected direction, with visible reason and stable recovery |
| Browser cannot satisfy isolation | Disable unsupported communication mode or offer a verified companion route; no hidden same-thread fallback |
| World/server changes | Clear private markers/proximity set and old context before accepting new-context media/position |

## 17. Deployment, LAN and economics

Start with one control process, one durable database and one LiveKit deployment; the database can be colocated. Control may later be accessed through a reverse proxy/gateway. Configure TLS/WSS, exact origins, CSP/frame policies and explicit proxy trust. The server owner manages keys, enrollment, backups, quotas and upgrades. Recording/egress infrastructure is not required for ordinary calling.

LiveKit includes TURN functionality; internet deployments still need correct public addressing, certificates/firewalls and relay tests. An HTTP web proxy alone cannot stand in for WebRTC UDP/TURN. Local/LAN operation needs local control/signaling/SFU plus a browser-trusted secure origin; plain HTTP on a LAN IP is not equivalent to localhost. No mandatory public cloud, CDN auth or vendor identity for the LAN path. A disconnected single machine can play without absent peers; it cannot call nonexistent devices. [S19, S21]

Bandwidth example, **illustrative arithmetic rather than a benchmark**: eight cameras each publishing 200 kbps and each delivered to seven recipients cause `8 × 7 × 200 kbps = 11.2 Mbps` of SFU output, approximately 5.04 decimal GB/hour before overhead. Four remote videos at 200 kbps consume roughly 0.8 Mbps downstream per viewer, plus audio/overhead. SFUs reduce sender replication; they do not remove server fanout costs. Simulcast may add uplink/encoding cost. Tile subscriptions and audio-only choices are the main savings.

Optional hosted plans have usage caps and changing terms. Do not promise a free public hub as a permanent dependency. The initial owner chooses self-hosting or a vetted managed project; players remain guests of our application in either case.

## 18. Verification and acceptance

All numeric budgets below are proposed initial acceptance criteria to calibrate with an unchanged game baseline in M0; they are not measured achievements. A failed criterion is a failing gate or an explicit user-approved scope decision, not an excuse to silently relax it.

| Gate | Evidence / proposed pass condition |
|---|---|
| A01 Isolation | Record actual supported browser/version/device/topology, execution/process evidence where inspectable, and a deliberate 2 s game-JS stall while capture/send and receive audio continue when explicitly enabled in the surface. Game-origin PTT must expire instead. No media objects or SDK lifecycle in the game bridge |
| A02 Input safety | Stalled/blurred game PTT stops within 750 ms plus measured scheduling tolerance; never changes public destination; surface mute responds independently |
| A03 Frame impact | Repeat identical scenes with off/audio/video at least three runs; initial target p95 game frame-time increase ≤5% or 1 ms, whichever is larger; investigate GPU/thermal contention separately |
| A04 Speech | Measure mouth-to-ear median/p95, first-syllable loss, dropout and reconnect under declared network profiles; provisional p95 target ≤300 ms at 50 ms RTT/1% loss/adequate budget |
| A05 Adaptation | Step down uplink/downlink independently; under persistent constraint enter the appropriate reduced mode within 5 s; no upgrade before 15 healthy seconds; no oscillation faster than configured dwell |
| A06 Hidden video | Verify subscription/bytes/decoded frames fall to no ongoing video delivery after a bounded transition; audio remains available |
| A07 Authorization | Outsider, removed member, demoted officer, stale token/socket/cursor and forged verified identity cannot receive protected data. Wrong-world malicious-client denial applies to server-verified contexts; user-asserted context filtering is not authentication |
| A08 Revocation | Exercise cached tokens against deleted/retired/new room names, control/API outage, refresh and restart; separately report control and media completion |
| A09 Durability | Concurrent last-owner changes, duplicate commands/messages, database failure, restart and outbox replay preserve invariants |
| A10 Devices / UI | Mic/camera refusal/unplug, autoplay, fullscreen/pointer lock, keyboard/touch, hide/resize/pin/filter, self-preview versus camera-off, reconnect and accessible status tested through served player entry point |
| A11 LAN | Two real devices join/call on disconnected LAN with trusted secure context and no mandatory public service; failure recorded precisely |
| A12 Resources | Bounded queues/memory/connections; repeated join/leave/world switch removes listeners/timers/tracks/DOM/subscriptions; camera LED/capture state checked |

Network matrix includes healthy broadband, uplink-only pressure, downlink-only pressure, added jitter/loss, TCP/TURN-only connectivity, outage/recovery and the point where even speech is infeasible. Report actual traffic shaping commands/tools and vet new tooling first. Browser matrix starts with desktop Chromium and explicitly audits Firefox/Safari plus Android/iOS; no support claim is inherited from a shared API name. Tests should compare calls with the game active, backgrounded and stalled.

Scoped unit/contract tests prove parsers, permissions, lease/quality state machines and durability. Real multi-client calls prove media and migration. Capture evidence for visible UI and motion. At each milestone, invoke the repository's independent milestone-bouncer once, resolve material findings, lint/format changed files only and expand tests by risk. Do not merge into the project on unit tests alone.

## 19. Delivery boundaries and decisions left open

M0 resolves platform/surface feasibility and measured budgets. M1–M2 deliver the small backend. M3 migrates and proves independent audio. M4 delivers team/base/text controls. M5 adds video and adaptation. M6 proves owner deployment, LAN and full acceptance. Details and exact task interfaces are in the companion plan.

Decisions deliberately left to evidence: embedded versus separate communication surface, direct bridge versus paired relay, exact supported browser/device set, pinned backend SQLite runtime/adapter, vetted LiveKit server SDK version, managed provider admission capabilities, and calibrated device/network budgets. Each has a named decision gate and fallback in the plan; none is an implicit successful implementation.

Deferred product additions: native companion unless required, Java voice-mod protocol compatibility, recording/transcription, screen sharing, custom video effects, E2EE, custom roles/per-channel secret ACLs, cross-community federation and multi-region scale-out. Named team channels and basic moderation remain in the product roadmap, even where the first backend slice starts with General.

The earlier code draft is not the source of truth, is not reviewed or approved by this design agreement, and must not be treated as authorized implementation. This documentation branch changes Markdown only.


<!-- project-order:continue -->
> **CONTINUE — P5 — Communications**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->

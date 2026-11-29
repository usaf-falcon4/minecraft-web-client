# Communications research and evidence ledger

Checked 2026-11-28. Primary documentation/source only. This ledger distinguishes observed facts from proposed design choices and experiments that still have to happen. See the [design](../superpowers/specs/2026-11-28-game-communications-design.md) and [plan](../superpowers/plans/2026-11-28-game-communications.md).

## External sources

| ID | Primary source | Supported finding and design consequence |
|---|---|---|
| S01 | [LiveKit server repository and license](https://github.com/livekit/livekit) | Open-source WebRTC SFU, Apache-2.0; viable self-hosted media foundation |
| S02 | [LiveKit self-hosting overview](https://docs.livekit.io/transport/self-hosting/) | Self-hosted audio/video/data supported; self-hosting and Cloud have different operational/security capabilities |
| S03 | [LiveKit pricing](https://livekit.com/pricing) | A free development plan exists with usage limits; unlimited free production calling is not established |
| S04 | [Jitsi security/access model](https://jitsi.org/security/) | Public service requires creator authentication while guests can join without accounts; not a universal no-login service guarantee |
| S05 | [mediasoup overview](https://mediasoup.org/documentation/overview/) | Low-level, signaling-agnostic SFU; flexible but more application plumbing than an existing LiveKit client needs |
| S06 | [W3C WebRTC API](https://w3c.github.io/webrtc-pc/) | Connection APIs are exposed on Window; moving an entire browser media client into an ordinary worker is not an available blanket design |
| S07 | [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) | Custom audio processing can run on a separate audio thread; this is not an OS-process guarantee |
| S08 | [MDN RTCRtpScriptTransform](https://developer.mozilla.org/en-US/docs/Web/API/RTCRtpScriptTransform) | Encoded audio/video transforms can run in workers; compatible API/SDK/browser versions still need verification |
| S09 | [Chromium site isolation](https://www.chromium.org/Home/chromium-security/site-isolation/) | Cross-site documents use isolated renderer processes on supported Chromium deployments; site differs from origin; platform exceptions exist |
| S10 | [LiveKit subscriptions](https://docs.livekit.io/transport/media/subscribe/) | Adaptive video follows attached element size/visibility; JS must use the track attachment API; selective subscriptions and track disabling can save delivery |
| S11 | [LiveKit codecs/dynacast](https://docs.livekit.io/transport/media/advanced/) | Supported codecs, simulcast/SVC and pausing unused publisher layers; these have distinct encoding and bandwidth costs |
| S12 | [MDN getStats](https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/getStats), [quality limitation reason](https://developer.mozilla.org/en-US/docs/Web/API/RTCOutboundRtpStreamStats/qualityLimitationReason) | Stats can inform application policy; fields and support vary, so missing values need explicit handling |
| S13 | [LiveKit grants/token lifecycle](https://docs.livekit.io/frontends/reference/tokens-grants/) | Room/source grants, token refresh and Cloud/self-hosted revocation differences; expiration is not a live-call termination mechanism |
| S14 | [LiveKit RoomService API](https://docs.livekit.io/reference/other/roomservice-api/) | Authenticated Twirp room creation/deletion and participant management; deleting a room disconnects current participants |
| S15 | [LiveKit text streams](https://docs.livekit.io/transport/data/text-streams/) | Realtime text does not provide durable history by itself; backend storage is needed for replay/retention |
| S16 | [LiveKit sample configuration](https://github.com/livekit/livekit/blob/master/config-sample.yaml), [config source](https://github.com/livekit/livekit/blob/master/pkg/config/config.go) | Self-hosted room auto-creation is configurable with `room.auto_create`; a managed provider's equivalent must be verified separately |
| S17 | [LiveKit encryption](https://docs.livekit.io/transport/encryption/) | E2EE is distinct from transport encryption and requires application key distribution/rotation; signaling remains a separate concern |
| S18 | [MDN postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage) | Exact target origin, incoming origin/source checks, validation and explicit transfer/pairing are required |
| S19 | [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay), [Permissions Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Permissions_Policy) | Secure contexts, device permission and embedded-frame delegation/activation are real feasibility constraints; ordinary LAN HTTP does not qualify automatically |
| S20 | [Node 22.13 SQLite documentation](https://nodejs.org/download/release/v22.13.0/docs/api/sqlite.html), [current SQLite documentation](https://nodejs.org/api/sqlite.html) | Version-specific API/stability differences matter; select/pin the independent backend runtime rather than assuming the repository floor exposes newer APIs |
| S21 | [LiveKit deployment/TURN](https://docs.livekit.io/transport/self-hosting/deployment/) | Certificates, public networking and relay configuration remain operator work; embedded TURN is available |
| S22 | [MDN COOP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Opener-Policy), [COEP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Embedder-Policy), [visibility changes](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event) | Embedding, opener relationships and background/page lifecycle require deployment-specific tests; cross-origin isolation is not the same claim as separate process ownership |
| S23 | [LiveKit Node SDK repository](https://github.com/livekit/node-sdks), [releases](https://github.com/livekit/node-sdks/releases) | Official server SDK candidate, maintained by LiveKit with published release history; pin/vet exact version before adding it |

No external source establishes the application's actual frame-time cost, speech latency, target hardware capacity, mobile background continuity, LAN certificate usability or a universally available embedded-process boundary. Those remain experimental gates.

Additional sources verified during reconciliation:

- **S24:** [LiveKit participant management](https://docs.livekit.io/intro/basics/rooms-participants-tracks/participants/): participant identity is unique per room; a duplicate identity disconnects the previous participant. Use a server-mapped media-session identity and explicit device takeover.
- **S25:** [LiveKit room management](https://docs.livekit.io/intro/basics/rooms-participants-tracks/rooms/) and [CreateOptions](https://docs.livekit.io/reference/server-sdk-js/interfaces/CreateOptions.html): explicit room creation and idle/departure timeouts require current-generation reconciliation, never stale-room recreation.

## Local observations

Baseline: `1eb87c5f517132df66d83806299649cef73e3aa2`. These references are repo-relative so they remain usable after worktree integration.

- [Voice lifecycle](../../src/voice/voiceChat.ts): LiveKit, lazy capture/PTT, manual nearby subscriptions; lines 150, 208, 267 and disabled adaptive/dynacast flags at 276–277.
- [Spatializer](../../src/voice/voiceSpatializer.ts): game-global entity lookup, renderer listener and rAF ownership; lines 30, 56, 75, 165, 181.
- [Custom channels](../../src/customChannels.ts): existing waypoint and voice entry points at 161 and 680.
- [Controls](../../src/controls.ts): communication key bindings at 100–103.
- [Chat provider](../../src/react/ChatProvider.tsx) and [builtin commands](../../src/builtinCommands.ts): local interception before server chat.
- [Server headers](../../server.js) and [fullscreen helper](../../src/utils.ts): COOP/COEP and document fullscreen influence surface feasibility.
- [Dependencies](../../package.json): installed integration direction already includes LiveKit client, Express, ws, React, rsbuild, Vitest and Playwright. No new framework was required for this research.
- Installed LiveKit 2.22 source inspected during research exposes speech/music presets at 24/48 kbps; the current client publishes without selecting the speech preset. This is an explicit bitrate ceiling opportunity, not a measured 50% reduction in total network use.

## Dependency and tooling decisions

| Candidate | Maintainer/activity evidence | Why existing pieces may be insufficient | Decision now |
|---|---|---|---|
| Existing LiveKit client | LiveKit; already declared in repository | Already covers browser transport; migrate ownership and verify supported options | Reuse installed version first; upgrades separately justified |
| `livekit-server-sdk` | LiveKit official Node SDK repository and release history, S23 | Browser SDK should not become a backend admin/token library; avoids custom general JWT/server protocol plumbing | Proposed, not installed; review exact version, license, runtime and recent activity before user approval |
| Built-in `node:sqlite` | Node.js core, versioned official docs S20 | Existing Express/ws do not provide transactional persistent state | Preferred candidate if pinned backend runtime/stability is acceptable; do not copy newer APIs into an older runtime |
| External SQLite adapter | Not selected | Only if built-in runtime choice is unsuitable | No approval or installation; name/maintainer/activity/license/rationale required first |
| Additional WebRTC/P2P framework | None selected | Existing LiveKit integration covers the intended route | Do not add |
| Native companion packaging | None selected | Only needed if browser support cannot meet required isolation/process boundary | Defer, with explicit product/dependency approval |
| Network shaping/capture tooling | Existing Playwright and OS/browser diagnostics preferred | Automated impairment/audio timing may require additional tools | Vet new tools first; record actual versions and commands in future evidence |

Repository policy requires new frameworks, CLIs and dependencies to be called out for approval with name, maintainer, maintenance activity and need. Planning a candidate is not approval to install it.

## Research conclusions and uncertainty

**Supported direction:** separate authoritative control service + LiveKit + separately owned browser communication surface. Existing client code makes LiveKit the least disruptive media choice. Permission enforcement, durable history and team/world policy remain application responsibilities.

**Claude corrections incorporated:** off-thread versus process distinction; cross-site versus cross-origin distinction; migration of existing voice; PTT leases; world scoping; guest recovery and ban limitations; independent directional adaptation; bounded concurrent rooms; no global blocking of replacement rooms during old-room retirement; secure-LAN proof.

**Illustrations only:** proposed codec/quality/bandwidth limits, hysteresis, timing/frame budgets and eight-camera fanout arithmetic. Recheck and calibrate them through M0/M5/M6. No current result should be described as a passing benchmark.

**Documentation-only scope:** an earlier prematurely created backend draft is preserved on a separate branch and is neither reviewed as implementation nor included in this documentation branch. This ledger and the signed agreement do not authorize using it as the implementation baseline.

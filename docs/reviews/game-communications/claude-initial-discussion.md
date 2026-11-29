# Initial architecture discussion with Claude

Historical summary review, before the full written spec and plan. The later written-document review and agreement supersede its conditional verdict. No source code was supplied for this discussion.

# Architecture review: communications design

I reviewed only your summary. I read no source, ran nothing and changed nothing. LiveKit and browser behaviour below comes from general knowledge and should be checked against the versions you use. Session metadata shows a branch commit titled "add standalone teams chat and media control service". I did not open it, and this verdict does not cover it.

The direction is sound: a small authoritative control service, LiveKit for media, and a separate owner of browser media. My main disagreements concern ordering, gaps in the isolation plan and the revocation rule.

## Must-fix decisions

**1. Define "off the main thread."** You made this mandatory and a separate process preferred. A native companion is therefore not needed now. My proposed rule is that capture, LiveKit, playback, video rendering and quality policy never run on the game thread. Minecraft chat and small bounded control messages may. You need to confirm this, including where team text and team management screens run.

**2. Correct the process claims.**
- A web page cannot demand or reliably detect a separate process.
- A different port or subdomain is usually the same *site*, so an iframe there may share the game's thread. Different origin is not enough.
- Desktop Chromium commonly isolates cross-site frames. Do not assume the same for mobile, Safari, Firefox or LAN addresses without testing.
- A popup with `noopener` loses the direct messaging link, and mobile browsers may suspend whichever page is in the background.
- A separate process still shares CPU, GPU, memory and network.
- Unsupported platforms need a stated outcome: communications unavailable, a separate device or window, or an explicitly accepted degraded mode. Never fall back silently to the game thread.

**3. Move the existing proximity voice.** If it stays in the game page while team voice moves out, the main requirement still fails, and you may get two LiveKit clients competing for the microphone. This migration needs its own milestone, preserving push-to-talk, device choice, mute, volume and speaking indicators.

**4. Test isolation before freezing contracts.** It is the riskiest requirement. A throwaway feasibility test should come before or alongside the backend, once code is allowed. It affects:
- microphone and camera permission, autoplay and user gestures in a frame;
- partitioned or evicted storage, which affects guest identity;
- HTTPS on LAN, since microphone access generally requires a secure context and plain HTTP on a LAN IP will not qualify;
- push-to-talk and fullscreen behaviour.

Also, video tracks cannot simply be handed to a cross-origin game page. Plan for video tiles and the drawer to be rendered by the communication surface. Overlay styling can wait, but this ownership cannot.

**5. Make push-to-talk fail safe.** Keys are pressed in the game but the microphone lives elsewhere. A stalled game could delay key-up and leave the mic open. Use a short transmit lease that expires unless renewed, and release it on blur or disconnect. A failed team message or transmission must never fall back to public.

**6. Tighten revocation.**
- Disable automatic room creation, or an old token may recreate a deleted room. Confirm this is possible on any managed service you offer.
- Admit remaining members to the new room as soon as it exists. Blocking them while the old room awaits deletion adds little protection, because the removed person has no credential for the new one.
- Tell clients to leave the old room immediately, even if the media server's admin API is unreachable.
- Decide how long private transmission continues after a client loses the control service. Longer favours availability; shorter limits exposure.
- Record the membership change and pending retirement in one transaction.
- Grant minimal token permissions. Disable client data publishing unless needed, so it cannot bypass text moderation.

**7. State what guests cannot guarantee.**
- A ban on a guest is easy to evade by making a new identity. Invitation or approval is the real barrier.
- Losing browser storage may lose team ownership. Provide an operator recovery path.
- A guest's Minecraft name is a claim. It must not control another player's mute settings, position or identity.
- On unverified servers, proximity is best effort. Client-side distance attenuation is not privacy.
- Teams and base coordinates need a server or world scope and a dimension. "One community per deployment" does not identify which Minecraft world a coordinate belongs to.

## Smallest sound starting backend

Use one Node process and one transactional store (SQLite is a reasonable candidate), containing:

- guest sessions with expiry, plus operator recovery;
- teams with fixed owner, officer and member roles, a written permission table and a last-owner rule;
- invite, request, approve, reject, kick and ban;
- one default private text and voice channel per team, with channel IDs that allow more later;
- scoped team text with bounded history, and base coordinates;
- room credentials with generations and retryable retirement;
- origin checks, rate limits and bounded queues.

Public chat stays on the Minecraft path. If credential issuing ships in this milestone, revocation ships with it.

## Contracts that preserve isolation

Keep two versioned contracts: **backend to communication surface**, and **game to communication surface**. The second should work over either direct messaging or a paired backend relay, leaving the gateway undecided.

- Plain serializable messages only: no media objects, DOM handles, shared memory or SDK types.
- The game never waits on communications for a frame.
- Game to communications: world context, latest position and orientation, push-to-talk lease, mute and volume, performance hints.
- Communications to game: connection state, transmit destination, speaking indicators, permitted base markers.
- Position updates are rate-limited, replace older ones and have a staleness rule.
- Direct messaging checks sender and origin; relay mode uses short-lived pairing.
- Media tokens and session secrets stay out of the game page. Base coordinates shown in-game are necessarily visible to it.

## Adaptive media corrections

- WebRTC and LiveKit already do congestion control. Add policy for subscriptions, layers and publishing limits without building a competing bandwidth estimator.
- Handle sending and receiving separately. A weak downlink should not automatically stop your camera upload.
- Simulcast and SVC cost sender CPU or bandwidth. Start with at most two simulcast layers and a broadly supported codec; defer SVC.
- 24 kbps Opus is the codec target, not network use. Overhead and redundant audio add to it. Test silence suppression for clipped speech.
- Subscribing only when someone starts speaking can lose first syllables. Keep small team channels subscribed and cap large proximity groups.
- Each extra room adds connection cost. Start with at most proximity plus one team room, one transmit destination, and video in one room.
- Degrade by reducing received video, then outgoing camera quality according to the pressure observed, then audio only. Limit speaker count last, and never silently mute the mic.
- The browser cannot guarantee speech priority over game traffic. Reducing media load is the available control.

**Hidden costs:** TLS certificates, TURN and firewall setup, upgrades, backups, moderation, and video bandwidth. As illustrative arithmetic, eight cameras at 200 kbps, each received by seven others, is about 11 Mbps of server output, or roughly 5 GB per hour before overhead.

## Reconciliation list

| ID | Verdict | Item |
|---|---|---|
| A1 | ACCEPT | Node control service; no raw media through it or gameplay packets |
| A2 | ACCEPT | LiveKit, server-held secrets, scoped tokens, self-hosted or managed |
| A3 | ACCEPT | Server-enforced membership and separate rooms per private channel |
| A4 | ACCEPT | Audio first, team voice independent of distance, clear transmit destination |
| A5 | ACCEPT | Backend completion does not prove the performance goal |
| C1 | CHANGE | Define the off-thread rule and unsupported-platform behaviour |
| C2 | CHANGE | Run the isolation test before freezing contracts |
| C3 | CHANGE | Plan migration of existing proximity voice |
| C4 | CHANGE | Specify both contracts and the push-to-talk lease |
| C5 | CHANGE | Revise revocation as in item 6 |
| C6 | CHANGE | Add world scope and explicit guest limits |
| C7 | CHANGE | Revise media policy and bound concurrent rooms |
| C8 | CHANGE | Treat secure LAN hosting as unproven until tested |
| D1 | DEFER | Overlay and gateway choice, within the constraints above |
| D2 | DEFER | Native companion, unless separate process becomes mandatory |
| D3 | DEFER | Verified identity plugin; reserve guest versus verified status now |
| D4 | DEFER | E2EE, SVC, custom roles, extra channels |
| D5 | DEFER | Video implementation and numeric performance targets until measurement |

Later acceptance tests should compare game frame times with communications on and off, and stall the game deliberately while checking audio, mute and push-to-talk. Run them per supported platform, under constrained networks and across reconnects.

## Verdict

**Design verdict: accept with stated boundaries**

The boundaries are C1–C8. They remain proposals until Codex and Claude reconcile them and you confirm C1. This verdict does not authorize code work or approve any existing implementation.

**Signed-off-by: Claude Code (claude-sonnet-5-5) — architecture only; no code approval**

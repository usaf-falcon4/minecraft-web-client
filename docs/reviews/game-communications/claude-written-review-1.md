# Architecture and builder-check review

Reviewer: Claude Code (`claude-sonnet-5-5`). I reviewed only the four supplied documents, with no tools or source reading.

**Builder check: material questions remain.** The direction is sound, but I would have to guess at consequential behaviour in the areas below.

## Ranked findings and corrections

### F1. World scope and proximity voice cannot be built as written (blocker; R07, R08, R12)

- Opaque `serverId`, `worldId` and `sessionNonce` have no defined issuer. No task builds the trusted plugin, and a raw address is declared insufficient.
- The bridge has no message for nearby membership, voice discovery or remote speaker positions. `pose.latest` does not say whose pose it carries.
- Nothing maps a LiveKit participant to a Minecraft entity, and display names may not index positions.
- The existing token issuer "must be located or supplied", but no task does this.
- A07 expects wrong-world and forged-identity denial, but a guest's context is client-asserted.

**Add to spec §7.2/§10:**

> Without a trusted integration, an officer or operator registers a GameContext in the backend. A player explicitly links the current connection to it in the communication surface. Its assurance is `user-asserted`. A change of connection or world clears the link until it is re-established or matches a stored player-confirmed mapping; ambiguity means unlinked. For user-asserted contexts, membership is the authorization boundary and context is only a display and routing filter. Wrong-world denial against a malicious member is guaranteed only for server-verified contexts. No M1–M6 task produces `server-verified` unless one is added.

Narrow A07 to match.

**Add to §15.1:** bounded, versioned messages for local listener pose, remote entity poses (with count and rate caps), proximity membership and legacy discovery. State how each entity binds to a hub participant, who may assert that binding, and what happens when it is unknown (for example, not audible in proximity). State who authorizes entry to a proximity room.

**Add an M0 task:** inventory the existing provider and its token flow. Decide whether legacy server-issued LiveKit credentials are supported through an adapter or retired. If they pass through the game page, document that exception to "no media secrets in the game".

### F2. Unsupported-platform enforcement is undefined (blocker; main priority, C1, C3)

- The documents forbid a same-thread fallback but never say how the product knows isolation holds at runtime.
- They do not say whether legacy in-game voice survives on unsupported platforms. Keeping it conflicts with R12; removing it takes away existing voice.
- A different port or subdomain is correctly rejected, but §17 omits the consequence: an embedded route needs distinct sites in the real deployment, including on the LAN.

**Add to §5.2:**

> Media is enabled only for browser, platform and deployment-topology combinations on the M0 tested list. Unknown combinations are disabled or use a verified companion route. M0 defines how the combination is detected and any startup probe. After migration, legacy game-page voice is [removed everywhere / retained only as an explicit, labelled opt-in]; this is a user decision at M0.

Require M0 and Task 6.1 to test the actual hostnames and certificates and document any two-site requirement. Add capture and send continuity during the stall to A01, which currently names only receive audio.

### F3. The game bridge has too much authority (security)

The command list lets the game turn on the camera, kick, ban, approve and edit. This conflicts with the explicit-user-action rule in §11, because the surface cannot tell a typed command from one forged by script in the game page. Allowed actions are mentioned only for the relay route.

**Add to §15.1:**

> The game is a lower-trust controller on both direct and relay routes, with a fixed action allowlist. It cannot grant device permission, arm the microphone for the first time, enable open mic or start the camera. Those require a gesture in the surface. PTT works only after in-surface arming and never triggers a permission prompt. Kick, ban, role, ownership, delete, invite and approval actions require confirmation in the surface. The authoritative capture indicator is in the surface. Only locally typed or bound input dispatches `/comms`; server-originated text, click actions and custom channels cannot. Relay pairing requires user confirmation in the surface.

`/comms video on` should open the surface's confirmation. Add negative tests to Tasks 3.1 and 4.2.

### F4. PTT cannot distinguish a fresh press from a delayed renewal (safety; C4)

Only `ptt.renew` and `ptt.release` exist. After expiry, a delayed renewal with a higher sequence looks like a new press. Over a relay, a steady delayed stream can also hold the mic open well past key release.

**Replace with:**

> `ptt.press {pressId}`, `ptt.renew {pressId, seq}`, `ptt.release {pressId}`. Only press opens a lease. Expired or released press IDs are permanently dead; renew never opens one. Press and release are not dropped by renewal rate limits. Relays do not buffer or replay PTT, and the route has a stated, testable maximum message age with its measurement method. A route that cannot bound it does not support game PTT.

### F5. Media authority and destination gaps (privacy)

1. Four devices per identity are allowed, but participant identity is only "subject". From background knowledge (verify), LiveKit disconnects a duplicate identity in a room. **Add:** participant identity is opaque and per media session, mapped server-side to the user; state whether one or several devices may hold media at once, and make revocation cover all of them.
2. A force-muted or publish-restricted user may reconnect with a cached publish-capable token. **Add:** any reduction of rights, including force-mute, demotion, device revocation and community ban, advances the affected generations unless a provider test proves cached or refreshed tokens cannot restore the right.
3. Camera and open mic behaviour on destination change is undefined. **Add:** video publishes only to the selected team/channel slot. Changing that channel or destination stops camera and open mic until explicitly re-enabled. State that server voice occupies the selected slot.
4. **Add to Task 2.3:** how current-generation rooms are recreated after idle closure or SFU restart, without ever recreating retired names.

### F6. Required work has no owning task (plan gaps)

| Missing work | Correction |
|---|---|
| Backend named-channel create/edit/delete (Task 4.1 is UI only) | Add to Task 1.3 or 2.1, including authorization, history policy and room retirement on delete |
| Backend pairing and optional relay (Task 3.1 lists only client files) | Add backend files, interfaces and tests to Task 2.2 or a new task before 3.1 |
| Force-mute, operator suspend, abuse reporting, server-voice enablement | Add a moderation task with API and tests before M3/M4 use it; add these rows to the §8 permission table |
| Community enrollment default and operator authentication | State a default (suggested: invite-code enrollment, host-local operator tooling) and assign it to Task 1.2 |
| Playwright config | Assign `e2e/comms/playwright.config.ts` to the first task that runs it |

### F7. Plan ordering and interfaces

- **Parallel backend contradiction:** the plan says backend work may run alongside the surface experiment, but M1 needs Task 0.2, which consumes Task 0.1. Split it: **0.2a** (domain contracts, permissions, runtime and dependencies; independent of 0.1) and **0.2b** (bridge and pairing contracts; consumes 0.1). M1 depends on 0.2a, with its own gate.
- **Task 0.1 prerequisites:** a real remote call needs a LiveKit server and token minting before any vetting is scheduled. Add a first step that vets and gets approval for the disposable server and token tool.
- **Task 0.2:** it runs `services/comms/vitest.config.ts` for RED before any task creates it. Add the config to its files and create it first.
- **Task 1.1:** `transaction<T>(fn)` permits async callbacks, which on one connection can interleave unrelated writes. Specify `transaction<T>(fn: (tx) => T): Promise<T>`, with a synchronous callback and no network or `await` inside.

### Smaller corrections (not blocking alone)

- **Enlarged view:** a viewer can request only layers the publisher already sends. State whether a request can raise publisher capture, or that 720p depends on the publisher's own ceiling.
- **Missing stats:** define the steady state when a browser never exposes a field, so "conservative" cannot mean permanent audio-only.
- **Task 3.2:** apply the 24 kbps speech preset and DTX at M3 rather than waiting for M5.

## Reconciliation verdict

| Item | Status in supplied text |
|---|---|
| C1 | Partial: policy present, enforcement missing (F2) |
| C2 | Present; fix ordering (F7) |
| C3 | Partial: migration named, discovery and fallback open (F1, F2) |
| C4 | Partial: both contracts present, PTT and trust gaps (F3, F4) |
| C5 | Core protocol present; extend to rights reductions and identity (F5) |
| C6 | Partial: scope and guest limits stated, context issuance missing (F1) |
| C7 | Largely present; destination-change behaviour open (F5) |
| C8 | Present; add the site-topology check (F2) |

The main priority has **not** been reduced to a backend project: R01, M0 and M3 keep it prominent, and adaptive quality has its own milestone and real-network gate. F1–F3 must be fixed for it to be buildable and enforceable. The initial discussion file was not supplied, so I checked C1–C8 only against the agreement table, not the original wording. The agreement correctly says consensus is still pending.

## Remaining factual uncertainty

- I did not check the cited URLs, source line references, installed package behaviour or the SHA256 values.
- The LiveKit duplicate-identity and idle-room behaviour, and same-site treatment of LAN addresses and ports, rest on background knowledge to verify.
- Isolation, background timer throttling, revocation, latency, frame impact and LAN certificates remain unrun experiments. Their evidence gates are appropriate and are not findings.
- The documents state documentation-only scope; I did not inspect the branch diff. No earlier prototype code is approved.

## Design verdict: **REJECT**

No acceptance signature is given, and this review does not agree to the documentation merge. Revise F1–F7 and resubmit with new hashes.

Hashes of the reviewed versions, as supplied:

| Document | SHA256 |
|---|---|
| Specification | `B62FF3B950CD6C9A834950FE463358962C8A6D838AD534CBF51BB647CB4E9954` |
| Plan | `403C07F74675ED1503F76CDCAFD8F11795D1B6CE956E83E4B15CDA999532C6CB` |
| Research ledger | `E3FA05B48E356F6B74219DEC8F06731B42D45AD8DABB8C8E7D4850EDC7291B2D` |
| Agreement | `1946BF681533563F1B4C04186F924FB75C5E0ED073A1B40E99F105043AB485EF` |

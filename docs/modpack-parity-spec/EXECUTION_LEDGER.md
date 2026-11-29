# Execution ledger

This is the integrator's current coordination record. The [task dispatch index](../superpowers/plans/2026-11-28-task-dispatch-index.json) defines planned dependencies and the [program map](../superpowers/plans/2026-11-28-program-task-map.json) maps the broader work packages. Their historical status fields describe the planning baseline. Record current execution state here until an implemented ledger replaces it.

## Current checkpoints

| Work | State | Evidence and remaining work |
|---|---|---|
| Voltz and Create source inventory | Partial | [Reference handoff](REFERENCE_CAPTURE_HANDOFF.md) records static inventories and selected runtime captures. Complete effective registries, configuration and behavioral observations. |
| Create server recipe and tag capture | Open | [Observer instructions](reference-capture/create-observer/README.md) describe the prepared run. Its output needs independent verification. |
| Raccoon, Mechanical Press and ship pilots | Open | [Acceptance guide](AGENT_ACCEPTANCE_GUIDE.md#first-source-to-web-pilots) defines the source and web evidence required for each. |
| ForgeMultipart static asset job | Accepted for its recorded scope | [Job review](jobs/20261128-forgemultipart-static/review.json) records the verdict and remaining viewer limitation. This does not close ForgeMultipart behavior. |
| Ammo mode | Specified | [Design](../superpowers/specs/2026-11-28-offline-modpack-extension-design.md#ammo-mode) and acceptance checks exist. Implementation and stain lifetime remain open. |

## Update protocol

1. Before dispatch, the integrator checks the branch and commit, task prerequisites, ownership and current records. Add a task row in the active assignments table with its parent IDs and evidence destination.
2. At each handoff, update its state, links, decisions and next action. Use `planned`, `in progress`, `blocked`, `ready for review`, `accepted` or `rejected`. A worker report does not itself mark the task accepted.
3. After independent review, link the verdict and raw evidence, then update the associated requirement and scenario records. Close a parent only when all required children and axes have accepted evidence. Record unresolved children even when a sample passes.
4. At phase boundaries reconcile this ledger against the task index, component index, program map and job statuses. Preserve requirement IDs and record additions, supersessions and evidenced dispositions. Correct stale status text and retain prior evidence links. Update the handoff and packaged manifest when their contents change.
5. Before context handoff or interruption, record active owners, exact next action, branch/commit, uncommitted changes, relevant tool sessions and blockers. Never assume an earlier agent's work exists solely because it was assigned.

## Active assignments

| ID and parent | Owner and write scope | State | Evidence, reviewer and next action |
|---|---|---|---|
| No active assignment | Integrator | Planned | Select a bounded packet from the acceptance guide and record it before dispatch. |

## Sizing packets

Prefer one component family, observer, animation family, interface or reproducible scenario per packet. A packet has one clear result, frozen inputs, a named test and disjoint write scope. Split a large task at independently reviewable boundaries, including reference capture, implementation and independent review. Keep tightly coupled changes with one owner when splitting would add coordination or obscure correctness.

Give agents links to only the relevant task, contracts, source IDs and evidence rather than the whole archive. Ask for a compact result and artifact paths. Reuse an agent for closely related follow-up work, and use a separate reviewer for acceptance. Small batches optimize attention and tokens while retaining all required coverage. Discovery time ranges in the program plan are sizing guides, not limits on completing the work.

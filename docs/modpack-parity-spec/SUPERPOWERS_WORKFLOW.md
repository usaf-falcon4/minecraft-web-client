# Superpowers assessment and proposed workflow

## Recommendation

Use Superpowers for disciplined subsystem design and implementation planning, while retaining the existing domain research and evidence catalogs. The appropriate order is brainstorming, design/specification, implementation plan, then authorized execution and review. The plan should follow the settled design. Apply that process to one independently testable subsystem at a time rather than generating one enormous speculative implementation document. [Project workflow](https://github.com/obra/superpowers#the-basic-workflow).

Superpowers was initially available but not installed. A later check confirmed version 7.0.1 installed. Brainstorming has now confirmed the existing app/launch flow, complete local offline play, combined content in one world and game-level feature toggles. A written design and fresh builder check exist. The user accepted all eight visual-review choices, including safe-copy existing-world support. Superpowers writing-plans has produced a [program plan and seven subsystem plans](../superpowers/plans/2026-11-28-modpack-extension-program.md). Execution, worktrees and game tests have not started; implementation is not authorized.

## How it fits the existing work

Brainstorming should begin with the current repository audit and known user requirements. Avoid reopening settled preferences or asking questions answered by the code. Concentrate on local/offline versus optional server authority, original save/server obligations and exact assets/services. Record alternatives, tradeoffs and remaining decisions before treating a design as approved. [Brainstorming instructions](https://raw.githubusercontent.com/obra/superpowers/main/skills/brainstorming/SKILL.md).

The existing PARITY_SPEC and program backlog are input material. They are not evidence of a formally approved, implementation-ready subsystem design. First use the host/save/container findings to define the small extension slice and its acceptance contract. Then split the wider program into package/lifecycle, authoritative content/persistence, renderer/animation, physics, computers, content and services designs with explicit shared interfaces.

For a settled subsystem, writing-plans should specify actual files to create/modify, exact consumed/produced interfaces, fixed values from the spec, meaningful test cases, verification commands and clear pass results. A task should have an independently reviewable deliverable; its internal steps are smaller checkable actions. Generic statements such as implement the mod or handle edge cases are insufficient. The skill explicitly recommends separate plans for independent subsystems. [Writing plans](https://raw.githubusercontent.com/obra/superpowers/main/skills/writing-plans/SKILL.md).

Do not invent detailed code signatures or expected test values while the reference semantics remain unknown. First close that missing reference or choose a documented design with an explicit tradeoff. Planning/research edits do not require pretending to run implementation tests. Existing source control, user preferences and task authorization remain governing constraints.

## Suggested document layout

Keep this research/project plan in `docs/modpack-parity-spec`. If Superpowers is adopted, its default implementation-plan location is `docs/superpowers/plans/YYYY-MM-DD-<subsystem>.md`, with an explicit link to the approved subsystem spec and back to this project plan. User/repository conventions can override that location. Keep a single authoritative version of each spec/plan and a durable progress/evidence ledger rather than duplicate copied checklists.

An eventual implementation plan should have a goal, architecture, stack, source spec, constraints, review risks, exact task ownership/interfaces, checkable steps and acceptance evidence. Dates and task status should be real. A future namespace could use separate foundation-container, lossless-persistence, module-lifecycle, entity-animation and moving-body plans. These filenames are examples, not documents already approved or tasks started here.

## Subagents after execution is requested

Superpowers' subagent-driven workflow uses a fresh implementer for a bounded task, review of spec compliance and quality, then broader final review. That aligns with the project's short-lived specialist strategy when interfaces and ownership are already settled. Use targeted task briefs and a durable ledger; adding agents cannot resolve an unknown save schema or physics contract automatically. [Subagent workflow](https://raw.githubusercontent.com/obra/superpowers/main/skills/subagent-driven-development/SKILL.md).

Keep the persistent integrator and current concurrency limit. Do not dispatch parallel writers to the same registry/save/protocol contract. Independent research and disjoint asset/module fixtures can run concurrently; shared integration needs coordinated ownership and review. A failed or blocked requirement remains visible rather than being accepted to keep the schedule moving.

## Reference status

The upstream links were reviewed on November 28, 2026 and target mutable main-branch documents. The installed version is 7.0.1. Recheck the active version before future execution. Existing program documents predate formal Superpowers design approval; applying its brainstorming guidance does not retroactively approve them or make the macro backlog an exact implementation plan.

Installed references for this machine:

- [Using Superpowers](C:/Users/parke/.codex/plugins/cache/openai-curated-remote/superpowers/7.0.1/skills/using-superpowers/SKILL.md)
- [Brainstorming](C:/Users/parke/.codex/plugins/cache/openai-curated-remote/superpowers/7.0.1/skills/brainstorming/SKILL.md)
- [Writing plans](C:/Users/parke/.codex/plugins/cache/openai-curated-remote/superpowers/7.0.1/skills/writing-plans/SKILL.md)

The offline question is settled: all required local gameplay must work without internet, through the current app. Both collections belong together. The user accepted the existing native-world scope, preservation/reload and grouping defaults. Approval advanced detailed planning only; the user's planning-only instruction remains in force.

# Agent guide

Guidance for AI coding agents (Claude Code, Codex, Cursor) working in this repository. `CLAUDE.md` imports this file; Codex and Cursor read it directly. Human contributors should start with [CONTRIBUTING.md](CONTRIBUTING.md).

Before changing code or project tooling, load [project-workflow](.agents/skills/project-workflow/SKILL.md). Its project-local `.worktrees/` location requirement is non-negotiable.

## Orchestrated project work

Use [prepare-new-workbench](.agents/skills/prepare-new-workbench/SKILL.md) to prepare/resume project ownership, branches and durable state. Follow [WORKBENCH-WORKFLOW](docs/superpowers/WORKBENCH-WORKFLOW.md) and [project priorities](docs/superpowers/PROJECT-ORDER.md): harness → project orchestrator → milestone branches → short-lived dedicated task agents. Tasks receive focused independent review before milestone integration; a fresh isolated milestone-bouncer gates integration into the orchestrator/project branch. Whole-project review plus independent Codex review reconcile to provisional sign-off, followed by critique, adversarial code review and final exact-SHA agreement before authorized main integration/versioning. Changes invalidate affected signatures. Planning/setup alone does not authorize implementation or pushes.

One orchestrator owns `docs/superpowers/workbenches/<project>/STATE.md` and the finding ledger; workers return handoffs. At most two independent projects run concurrently, with explicit disjoint ownership and serialized shared-contract changes. Full protocol, state fields and review boundaries live in the linked workflow; preserve the separate modpipe worker/judge rules.

## Repository

A Minecraft web client: TypeScript, React UI, three.js rendering through the `minecraft-renderer` package, bundled with rsbuild. Node 22 or newer, pnpm 10 (`packageManager` in `package.json`).

| Task | Command |
|---|---|
| Install | `pnpm i` |
| Dev server (app on :3000, proxy on :8080) | `pnpm start` (or `pnpm dev-rsbuild` without the proxy) |
| Type-check everything | `pnpm tsc` |
| Lint | `pnpm lint` (`src` and `cypress` only) |
| Unit tests | `pnpm test-unit` |
| Modpack pipeline | `pnpm modpipe <command>`; tests: `pnpm test-modpipe` |
| Agent config sync | `pnpm agents:sync`, drift check: `pnpm agents:check` |

If `pnpm <script>` refuses to run because it cannot reach the registry to verify itself, do not bypass the signature check. Run the binaries directly instead, for example `.\node_modules\.bin\tsx scripts/modpipe/cli.ts ...` or `.\node_modules\.bin\vitest run --config scripts/modpipe/vitest.config.ts`. When starting `rsbuild dev` directly, put `node_modules/.bin` on `PATH` first, because its prep step shells out to `tsx`.

### Globals and layering

- The global `bot` is the Mineflayer bot instance. Use it directly anywhere under `src/`. Never reference it from renderer code (`renderer/` or the renderer package); renderer code receives state through explicit interfaces such as `worldRenderer.playerState`, implemented in `src/mineflayer/playerState.ts`.
- In `src/`, use the global `appViewer` (from `src/appViewer.ts`) as-is. Do not import it and do not write `window.appViewer`.
- Other globals usable without a `window.` prefix are declared in `src/globals.d.ts`.
- Cursor also loads this rule from `.cursor/rules/vars-usage.mdc`; keep the two in agreement.

## Modpack porting

The long-term goal is recreating content from two pinned Java modpacks (Voltz on 1.7.10, Create Guns and Boats on 1.19.2) in the web client. Research and plans are in [docs/modpack-parity-spec/](docs/modpack-parity-spec/README.md). The current foundation covers static assets only: textures and `.mcmeta` sidecars (animated textures included), JSON, OBJ, MQO and Techne models, blockstates, sounds, lang, recipes, loot tables and tags, plus GeckoLib animation and geometry, particles, MCHeli definitions, Ponder schematics and shader JSON. Motion and behavior that Java code produces are recorded in a per-job animation dossier and stay in the unknown tier. Nothing is registered in-game yet. `pnpm modpipe coverage <pack>` shows what the pipeline cannot classify yet.

### Tools own bytes, agents own judgment

Every byte that moves from a JAR into a package goes through `pnpm modpipe` (source in `scripts/modpipe/`). Agents never copy, edit or hand-write asset files, manifests, reports or job JSON. Agents choose the scope, read results, inspect visuals, write the Markdown judgment files (`handoff.md`, `review.md`, `reflection.md`, plus the judge's `review.json`), fill the judgment fields of `animation-dossier.json` (the tool writes its skeleton and the facts it detects, and validates the rest against the files) and propose toolchain improvements. If the tool can't do something you need, that is a `tooling-gap` finding, not a reason to work around it by hand.

### Hard rules

- **Source installs are read-only.** The CurseForge instance folders referenced by `docs/modpack-parity-spec/evidence/` are never written to.
- **Rights are unresolved.** Extracted files, packages, capture PNGs and in-game reference screenshots stay in gitignored locations (`.modpack-work/`, `docs/modpack-parity-spec/jobs/*/captures/*.png`, `docs/modpack-parity-spec/reference-capture/**/*.png`). Never commit real mod assets or renders of them. `modpipe build --distributable` refuses while rights are `unresolved` or `restricted`.
- **Strict criteria, no soft passes.** Exact-tier checks must be at 100%. A failure is fixed, the scope is changed through a recorded scope change, or the judge approves a waiver for that specific check and subject. Unknown-tier items (Java-generated content) are always listed and never counted as passing.
- **Frozen tolerances and denominators.** The selection, denominator and acceptance checks are frozen when a job is created. Relaxing a tolerance or shrinking a denominator to get a pass is a defect; the `acceptance-integrity` check and the judge both look for it.
- **Worker and judge are separate.** The worker never writes `review.md`/`review.json` or approves waivers. The judge never edits the worker's outputs.
- **New tools need vetting.** Do not add frameworks, CLIs or dependencies without calling them out for approval first: name, maintainer, maintenance activity and why existing dependencies don't cover it.

### Workflow

One job is one bounded, homogeneous batch (about 10 to 25 assets from one container). The lifecycle, file layout and command list are in [docs/modpack-parity-spec/jobs/README.md](docs/modpack-parity-spec/jobs/README.md); `pnpm modpipe --help` has every flag. In short:

1. Worker: `inspect`, `job new`, `extract`, `validate`, `build`, `capture --animations --verify`, `dossier new` and fill it (when the batch has animated or behavior assets), fill `handoff.md`, `job handoff`.
2. Judge: `review rerun`, spot checks against the JAR, independent captures, `review.md` + `review.json`, `review verify`.
3. Worker: `reflect`, fill `reflection.md`, `reflect` again, `job close`.
4. Lessons that recur in two or more jobs are promoted into validators, CLI behaviour or skills via [LESSONS.md](docs/modpack-parity-spec/LESSONS.md).

### Skills and agents

Canonical sources live in `.agents/`; `pnpm agents:sync` writes the copies each tool discovers (`.claude/`, `.cursor/`, `.codex/`). Edit only the `.agents/` sources, then run the sync. `pnpm agents:check` fails when the copies drift.

| Skill | Use it for |
|---|---|
| `prepare-new-workbench` | Prepare/resume project authorization, branches, ownership, durable state and orchestrator/review handoffs without starting unauthorized implementation |
| `project-workflow` | Project-local worktrees, feature/task branches, meaningful tests, extensible code and logical commits; scoped checks until milestone |
| `milestone-bouncer` | Project→milestone→task gate: one adversarial/multi review + consensus sign-off before merging a milestone into the project; changed-file lint/format; expand tests with confidence |
| `modpack-inspect-extract` | Choosing a batch, creating a job, inspecting and extracting, stop conditions |
| `modpack-validate-build` | Reading reports, tiers, waivers, building packages |
| `modpack-asset-viewer` | Library and object mode, what to look at per asset role, deterministic captures and texel parity |
| `modpack-job-reflect` | Handoff, review intake, reflection format, promoting lessons |

| Agent | Role |
|---|---|
| `project-orchestrator` | One project's state, dedicated task dispatch, milestone integration and independent project/Codex/critique/adversarial gates |
| `milestone-bouncer` | Milestone gate: adversarial review, fix drive, changed-file lint/format, confidence-expanded tests, consensus accept/reject before project merge |
| `modpack-porter` | Worker: runs one job end to end and reflects after the verdict |
| `modpack-verifier` | Judge: independently re-validates, spot-checks and records the verdict; read-only except its review files |

### Milestone gate (all non-modpack feature work)

Tasks run **scoped** tests/lint/format only and merge into the milestone/feature branch — not into the project. When the milestone (task collection) is complete, invoke **`milestone-bouncer`** once: adversarial/multi review (optional `/review-bugbot` / `/review-security` as inputs), fix findings, lint/format **changed files only**, expand tests with confidence, then consensus sign-off. Merge into the project only after `accept`. Do not run full-repo suites as a task default.

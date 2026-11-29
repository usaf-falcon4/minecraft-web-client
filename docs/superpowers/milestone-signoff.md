# Milestone sign-off: premerge-fixes

- Verdict: accept
- Branch: codex/feature/premerge-fixes → main
- Head: 01393a08
- Base: 1eb87c5f
- Reviewer: milestone-bouncer (Claude, independent context, three passes)
- Slash inputs: bugbot none, security none

## Findings

| Severity | Location | Finding | Resolution |
|---|---|---|---|
| major | `src/opencraft/worldgen/noise.ts` (fix-sync-bugs, first version) | Worlds made with a typed seed on main would reopen with different terrain. | fixed in 1eb87c5f before this branch |
| minor | `src/opencraft/worldgen/noise.ts`, `classic.ts` | The special cases for seed 0 changed worlds made with a typed 0. | fixed |
| minor | `scripts/graphics/viewerData.ts` | The dev middleware limited the entity textures the game loads. | fixed |
| minor | `src/modpackViewer/index.ts`, `scripts/modpipe/commands/view.ts` | Library links opened the graphics demo. | fixed |
| minor | `src/opencraftAssistant.ts` | `/ai stop` did not free the assistant. | fixed |
| minor | `src/opencraftAssistant.ts` | A timeout while the answer was arriving showed the wrong message. | fixed |
| minor | `src/opencraft/worldgen` (accepted gap) | An older save that randomly drew seed 0 (about 1 in 2^31) now opens with the noise generator. | waived: cannot be told apart from a typed 0; documented in the code |
| note | noise worlds | Saving and reopening noise worlds, and offering the type in Create World, are not covered here. | deferred: in progress on codex/task/open-items-noise |

After the last review pass, two test-only edits were made: fake timers are now restored in `afterEach`, and the noise-world smoke test got a longer time limit after exceeding 60 s once on a busy machine.

## Checks run (changed-scope)

- Format/lint: ESLint on `{src,e2e}`, no errors (warnings remain); `eslint e2e/smoke.spec.ts` after the last edit.
- Tests: unit 368, modpipe 66, graphics 9, `agents:check`, `scripts/checkDiamondSquareShim.mjs` (189 chunks, 0 different).
- Expanded: `tsc`, production build, both single-file builds, Playwright smoke tests (3 tests, run twice after the last edit, 6 of 6 passed).
- Baselines: GitHub CI has not run on this branch.

## Consensus

- Adversarial review: pass
- Slash reviews reconciled: n/a
- Ready to merge into project: yes

# Milestone sign-off: review-fixes

- Verdict: accept
- Branch: codex/feature/review-fixes → main
- Head: 0a8dbd928ce05564bc88d718fc35d956c0c4464c
- Base: af6768ac
- Reviewer: milestone-bouncer (Claude, independent context)
- Slash inputs: bugbot none, security none

## Findings

Found by a read-only review of `94e591fa..fdd0d926` on main, and by the gate reviews of this branch.

| Severity | Location | Finding | Resolution |
|---|---|---|---|
| major | `src/react/CreateWorld.tsx`, `src/worldgen/datapack.ts` | The extra worldgen datapack is one device-wide setting, so changing it alters new terrain in saved noise worlds. | deferred: not changed here; awaiting a product decision |
| major | `src/worldgen/datapack.ts` | Noise worlds do not record which datapack layers built them. | deferred: same decision |
| minor | `src/react/noiseWorldVersion.ts` | Version text such as `1.17.100` passed the 1.18 guard. | fixed |
| minor | `src/react/CreateWorld.tsx` | The guard failed open for text that is not a release number. | fixed |
| minor | `scripts/build.js` | The worldgen worker script was not precached. | fixed |
| minor | `scripts/modpipe/sourceInventory.ts` | Corrupt archives passed, and skipped or renamed entries were not reported. | fixed |
| minor | `scripts/modpipe/sourceInventory.ts` | A central directory name that differs from the local header name is not detected. | deferred-minor: documented in the commit message |
| minor | `docs/modpack-parity-spec/reference-capture/verify_handoff.py` | Packaged documents could be dropped without failing verification. | fixed |
| minor | `docs/modpack-parity-spec` | The research bundle failed verification on main after roadmap edits. | fixed: manifest and ZIP rebuilt |

## Checks run (changed-scope)

- Format/lint: ESLint on `{src,e2e}`, no errors (warnings remain).
- Tests: unit 398, modpipe 96, graphics 9, `agents:check`, `scripts/checkDiamondSquareShim.mjs`.
- Expanded: `tsc`, modpipe `tsc`, `verify_handoff.py --archive`, production build, both single-file builds, Playwright smoke tests (3 of 3).
- Baselines: GitHub CI has not run on this branch. `src/storageWrites.test.ts` failed once under load on an earlier base; main has since given it a longer wait.

## Consensus

- Adversarial review: pass
- Slash reviews reconciled: n/a
- Ready to merge into project: yes

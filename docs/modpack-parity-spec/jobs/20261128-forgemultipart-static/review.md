# Review: 20261128-forgemultipart-static

Judge: modpack-verifier (gpt-5.6-sol)
Verdict: accept

## Independent validate re-run
`review rerun` passed every exact-tier check at 100%. `review-validate.json` sha256: `efdc513b2acbfaadba7b64b3fc310205a46e09d85d2c056044ca92d0d7007a4a`. Its checks, scorecard, objects and overall result match the worker report; only the expected `generatedAt` value differs. The unknown-tier `java-generated-content` item remains listed at 0/1 and is not counted as passing.

## Spot checks against the source container
Random sample 5/22, seed `1928622210`; each sha256 was independently re-read from the source JAR and matched the frozen selection, manifest and package file:

- `assets/microblock/models/saw.obj`: match
- `assets/microblock/textures/items/sawIron.png`: match
- `assets/multipart/lang/cs_CZ.lang`: match
- `assets/multipart/lang/pl_PL.lang`: match
- `assets/multipart/lang/pt_BR.lang`: match

Independent `capture --all --views all --repeat 2 --verify` produced 6 captures, all byte-identical across both repeats. Texel parity passed 5/5 sprites: saw 4096/4096, sawDiamond 256/256, sawIron 256/256, sawStone 256/256 and stoneRod 1024/1024. The OBJ capture visibly contains the complete hacksaw geometry with normal shading, and the texture captures look consistent with their source sprites/sheet.

## Scope, rights, waivers, tolerances
The denominator is 22 and equals the 22 frozen selection entries and 22 manifest assets. There are no scope changes. The acceptance digest remains `db2b6993b879c2f512cfc2306228205a0f9ac285d9f879195009f795166a9b9e`, with no acceptance changes and no relaxed tolerance. There are no waivers. Rights remain `unresolved` in the job and every manifest asset.

The handoff acknowledges all vacuous exact checks: `model-references` 0/0 and `blockstate-models` 0/0 because this legacy selection has no JSON models or blockstates, and `overlap-precedence` 0/0 because no selected paths overlap. These are acceptable for this static legacy batch. `java-generated-content` is explicitly listed as unknown 0/1 and excluded from the exact-tier pass.

## Findings (ordered by severity)
- **minor / tooling-gap / `voltz:microblock/model-obj/saw`:** The library card uses a generic `model-obj` placeholder and the interactive object page omitted the Render panel/geometry, contrary to the viewer skill's object-mode guidance. The deterministic capture path did render the complete normal-shaded geometry, so this limits interactive inspection but does not invalidate the package.

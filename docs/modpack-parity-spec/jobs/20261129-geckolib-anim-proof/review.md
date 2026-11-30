# Review: 20261129-geckolib-anim-proof

Judge: modpack-verifier (claude-opus-5-5)
Verdict: reject

## Independent validate re-run
`modpipe review rerun --job 20261129-geckolib-anim-proof`: PASS, with every exact check at 100%. review-validate.json sha256 is `1f776e7e346034af0264d477916b2837073ab2d433167e4a075a758bbf7312e9`. The per-check statuses, counts and failure lists match the worker's report.json. The two file hashes differ only by `generatedAt`. Unknown tier: java-generated-content 0/78 and animation-dossier 0/5, listed and not counted.

## Spot checks against the source container
`modpipe review spot-check`, sha256 re-read from mods/geckolib-forge-1.19-3.1.40.jar and compared with the selection, manifest and package file. All 5 of 5 entries match: seed 902947351 covered bat, creeper and extendedrendererentity, seed 1 covered botarium, and seed 2 covered bike. Three seeds were needed because the tool returns 3 of a requested 5 (see findings).

I also read the dossier facts against the files, which are byte-identical to the JAR:
- botarium, creeper and extendedrendererentity: each clip's lengthTicks is round(animation_length * 20) and each loop flag matches the file. extendedrendererentity omits 13 clips that have no animation_length, as noted. Confirmed.
- bat and bike: neither file contains keyframe objects or animation_length. Every channel is a constant vector or Molang. The recorded "lengthTicks 40 from highest keyframe time (2 s)" is not in the file. The "2" is the last index of an [x,y,z] array. Not confirmed.

Visuals: no captures. The dev server was down, and the package holds only animation JSON with no geometry, so nothing in this batch can be rendered.

## Scope, rights, waivers, tolerances
- The denominator is 5 and equals the selection size. There are no scope changes.
- The acceptance digest is unchanged (acceptance-integrity 27/27), with no acceptance changes and no tolerance relaxed.
- There are no waivers.
- Rights remain unresolved.
- Vacuous 0/0 checks: model-references, blockstate-models, asset-metadata and overlap-precedence. They are acceptable here because the batch is animation JSON only, with no models, blockstates, textures or overlapping entries. The handoff does not acknowledge them.
- `dossier check` reports the dossier complete and valid, but it does not catch the bat and bike lengths.

## Findings (ordered by severity)
1. blocker, metadata-mismatch, bat.animation: the clip lengths are invented from array indices, not keyframe times. animation.bat.spin is omitted on a rule that would equally exclude fly, walk and idle.
2. blocker, metadata-mismatch, bike.animation: the clip length is invented. The file is pure Molang and states no period.
3. major, tooling-gap, `review spot-check`: the sampling loop compares against a shrinking pool, so it returns about half the requested sample.
4. major, tooling-gap, `dossier check`: it accepts a recorded clip length the source file cannot confirm.
5. minor, process, handoff.md: the vacuous checks are not acknowledged, and the bat/bike status contradicts itself.
6. minor, evidence-missing: no captures. Nothing is renderable in this batch.

To pass: either omit bat's and bike's Molang-only clips, as the tool does for extendedrendererentity, or record them with no length and a note that the length comes from Molang and needs a reference capture. Treat every keyframeless clip, including bat.spin, the same way.

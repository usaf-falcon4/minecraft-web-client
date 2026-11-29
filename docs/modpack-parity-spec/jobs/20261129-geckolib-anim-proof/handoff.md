# Handoff: GeckoLib animation proof (worker)

Scope: 5 animation files from mods/geckolib-forge-1.19-3.1.40.jar (first 5 by path, frozen at job creation; 31 matched).
Exact checks: validate PASS, all exact checks at 100%.
Unknown tier (listed, not counted): java-generated-content 0/78 (Java model/animation code), animation-dossier.

Dossier judgment (static data only):
- botarium, creeper, extendedrendererentity: recorded as animated with clips taken from animation_length and loop. Runtime motion, timing and triggers still need a reference capture, so they stay unknown-tier.
- bat, bike: recorded; lengths derived from keyframe times (2 s), not from animation_length.

Known limits: no in-game or reference capture was taken for this job; Java-generated behavior is not verified.
Requested of the judge: confirm the frozen selection, re-validate from scratch, spot-check the animation JSON against the JAR, and decide the dossier entries for bat and bike.

Status: all five dossier entries recorded from static data. bat and bike clip lengths are derived from their highest keyframe time (2 s). bat.animation.json animation.bat.spin has no keyframes and is omitted. Runtime motion and triggers stay unknown-tier until a reference capture exists.

## Correction (after judge rejection)
- The earlier status above is superseded. bat and bike are back to todo: their lengths were derived from constant vectors, not keyframe times, and the judge rejected them. The bat spin clip is omitted (no keyframes).
- Judge verdict: reject (review.md). Required fixes: bat and bike need a reference capture, or they stay todo with no length; the dossier check must not accept lengths the source cannot back up (open tooling gap).
- Recorded entries (botarium, creeper, extendedrendererentity) stay unknown-tier for runtime behaviour until a capture exists.

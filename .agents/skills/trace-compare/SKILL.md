---
name: trace-compare
description: Compare reference vs candidate traces with frozen tolerances and held-out scoring via scripts/parity/traceDiff.ts. Use after mcref or web-twin captures to score pose, series, events or grids without soft passes.
---

# Trace compare

```bash
# Unit tests cover the contract:
pnpm test:reference-tooling
```

API (`scripts/parity/traceDiff.ts`):

- `diffPose` / `diffSeries` / `diffEvents` / `diffGrid`
- Held-out half scores; fit half is diagnostic only
- `parseMotionJsonl` / `parseSoundJsonl` for probe outputs
- Image kind returns a tooling-gap until an image-diff library is vetted

Never raise `maxAbsError` or shrink the denominator to obtain a pass. Slot digests into `sealCapture` / judge evidence, not as a silent green check.

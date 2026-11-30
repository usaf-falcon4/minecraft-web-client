# mcref

Disposable Minecraft reference-client lifecycle. CurseForge instance folders stay read-only.

```
pnpm mcref prepare --pack create --json
pnpm mcref deploy-probe --run-dir <dir>
pnpm mcref run --run-dir <dir> --scenario scripts/geckolib-capture/queue.example.json --out .data/mcref-out --json
pnpm mcref collect --run-dir <dir> --out .data/mcref-collect --traces .data/mcref-out
pnpm mcref stop
```

Exit codes: `0` ok, `1` scenario failure, `2` crash/timeout, `3` usage.
Overrides: `MCREF_PACK_ROOT`, `MCREF_INSTALL_ROOT`, `MCREF_JAVA`, `MCREF_LOCK`.

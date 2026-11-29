# Anti-patterns (reject or demand fix)

## Process (this SDLC)

- Full-repo test/lint as a **task** gate
- Self-review as the only review before **project** merge
- Merging a milestone without sign-off
- Re-running adversarial review after every tiny task
- Weakening tests, snapshots, or linters to go green
- Parallel writers on the same shared contract without serialization

## Design / code

- **God object / ball of mud** — one type knows everyone
- **Shotgun surgery** — one change touches unrelated packages without a facade/boundary
- **Lava flow** — dead feature flags and commented-out systems left “just in case”
- **Golden hammer** — same pattern forced everywhere (e.g. DI container for a script)
- **Premature abstraction** — interface/impl pairs with one implementation and no test seam need
- **Leaky abstraction** — IO/ORM/HTTP types in domain cores
- **Boolean blindness** — APIs with many positional bools; prefer options objects/enums
- **Silent catch** — swallowed errors without log/metric/return
- **Stringly typed** — raw strings for IDs, states, routes that should be typed/const
- **N+1** — queries or awaits inside loops without batching
- **Unbounded collections** — user/network input grows memory without limits
- **Time bombs** — `sleep` in tests/prod to “wait for” races instead of synchronization

## Security

- Concatenated SQL / shell / HTML from user input
- Secrets in source, logs, or client bundles
- AuthZ checked only on the client
- Path join with user segments without root confinement
- `eval`, dynamic `Function`, `pickle` on untrusted data
- Over-broad CORS or `*` credentials

## Testing

- Tests that mirror implementation line-by-line (break on every rename, catch nothing)
- Snapshot oceans without human-reviewed intent
- Flaky time/network tests without fakes
- Asserting only that a mock was called, not an observable outcome

## UI

- Unlabeled controls; focus traps; unreachable error text
- Layout that only works at one viewport
- Blocking the main thread with sync crypto/parse on large payloads

When an anti-pattern is pre-existing and untouched, list it as `note` unless the milestone makes it worse — then `major`/`blocker`.

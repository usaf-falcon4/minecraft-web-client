# Language standards (review baselines)

Hold these as **default bars** when reviewing milestone diffs. Defer to a project’s documented style when it conflicts, but never to weaker security or correctness.

## TypeScript

- Prefer `strict` options; avoid `any` and unchecked `as` — use narrowing, `satisfies`, discriminated unions.
- Public APIs: explicit return types on exported functions; keep internal inference free.
- Exhaustive `switch` on unions (`never` default).
- Async: no floating promises; abort/cancel on teardown; don’t ignore `Promise` rejections.
- Modules: avoid deep relative cycles; prefer barrel files only when they don’t create circular import traps.
- Dates: prefer explicit UTC/zone libraries already in the project; never parse locale date strings ambiguously.

## React (modern)

- Function components; prefer React Compiler–friendly code (stable pure renders). Don’t add `useMemo`/`useCallback` by default unless the project already depends on them or a measured problem exists.
- Effects: synchronize with external systems only; derive values during render when possible. Cleanup subscriptions, observers, and animation frames.
- State: lift only as far as needed; URL/search params for shareable UI state when appropriate.
- Lists: stable keys (ids), not array indices for reorderable data.
- Accessibility: label controls, manage focus on open/close, don’t remove outline without replacement, honor `prefers-reduced-motion` when adding motion.
- Concurrent-friendly patterns (`startTransition`, `useDeferredValue`, `useEffectEvent`) when the project already uses React 19+ patterns — don’t invent a parallel state library mid-milestone.

## JavaScript (browser / Node)

- ESM unless the package is CJS-only; don’t mix carelessly.
- Prefer `globalThis`; feature-detect, don’t UA-sniff for capability.
- StructuredClone / explicit DTO copies across worker boundaries; no shared mutable graphs without protocol.
- Crypto: Web Crypto / platform libs; never roll your own.

## HTML

- Semantic elements (`button`, `nav`, `main`, headings in order).
- Forms: associated `label`, meaningful `name`, native validation where enough.
- Images: width/height or aspect-ratio to reduce CLS; `alt` that fits context (empty alt for decorative).
- Don’t rely on click-only handlers without keyboard equivalents for non-native controls.

## CSS

- Prefer existing design tokens/variables; avoid one-off magic numbers that fight the system.
- Logical properties where the project uses them; responsive via fluid layout, not only device sniffs.
- Avoid `!important` wars; specificity calm.

## SQL

- Parameterized queries only; never string-build user input into SQL.
- Transactions for multi-step writes; know isolation needs (check race windows).
- Explicit column lists in `INSERT`/`SELECT` for durable migrations.
- Migrations: forward-only in prod discipline; expandable then contractible for large tables; index before removing filter columns used in prod.
- Beware `SELECT *` in app code; beware unbounded `IN` lists.

## Python

- Type hints on public APIs; `mypy`/`pyright` clean for touched modules when the project uses them.
- Virtualenv/poetry/uv per project; don’t invent a new packager mid-milestone.
- Exceptions: catch specific types; use context managers for resources.
- Dataclasses / pydantic already in stack — don’t add a competing validator.
- Async: don’t call blocking IO on the event loop; use the project’s httpx/asyncio patterns.

## Go

- Accept interfaces, return structs; keep interfaces small at consumption sites.
- Error wrapping with `%w`; compare with `errors.Is`/`As`.
- Context as first parameter on blocking/network calls; honor cancel.
- No goroutine leaks — wait groups/errgroups, bounded workers.
- Modules: tidy commits separate from feature when possible; don’t bump major deps silently in a feature milestone without note.

## Other popular app/web languages (when present in the diff)

### Rust
- No `unwrap` on untrusted paths; prefer `?` and typed errors.
- Send/Sync intentional; async cancel safety at await points.
- Avoid `unsafe` without a documented invariant comment.

### Java / Kotlin
- Nullness annotations / Kotlin null safety honored at boundaries.
- Prefer structured concurrency (coroutines scopes) over global fire-and-forget.
- Jackson/Gson: unknown properties policy explicit for public APIs.

### C#
- `async` all the way; no `.Result` / `.Wait()` on UI or ASP.NET request threads.
- Nullable reference types respected; record DTOs for serialization edges.

### Swift
- Value types for data; actors/`async` for shared mutable state.
- Retain cycles: `[weak self]` in escaping closures when needed.

### Ruby / PHP / Rails / Laravel
- Strong params / request validation; CSRF protections left on.
- N+1: use includes/eager load; watch callback soup.

### Shell (shipping scripts)
- `set -euo pipefail` where appropriate; quote expansions; no `curl | sh` in trusted paths.

## Cross-cutting

- Logging: no PII/secrets; correlate with request/trace ids if the stack has them.
- Config via env (`JSTACK_<KEY>` when this org’s convention applies; never invent `CURSOR_` for app secrets).
- Feature flags: default-safe; remove after bake, don’t pile lava flow.

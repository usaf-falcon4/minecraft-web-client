# Changed-file checks (lint, format, tests)

Prefer the **project’s** documented commands from `AGENTS.md` / package scripts. Below are patterns when the project does not already define a changed-file recipe. Always restrict to paths from:

```bash
git diff --name-only <base>...<head>
```

## Discovery

```bash
# Files in the milestone (three-dot)
git diff --name-only --diff-filter=ACMR <base>...<head>

# By extension
git diff --name-only --diff-filter=ACMR <base>...<head> -- '*.ts' '*.tsx'
```

## TypeScript / JavaScript / React (this repo and typical pnpm apps)

```bash
# ESLint changed files only (example)
pnpm exec eslint --max-warnings 0 <changed.ts/tsx/js files>

# Prettier / dprint on changed files only
pnpm exec prettier --write <changed files>
# or: pnpm exec dprint fmt <changed files>

# Scoped unit tests: pass file paths Vitest/Jest understand
pnpm exec vitest run path/to/file.test.ts path/to/other.test.ts
# Avoid: pnpm test-unit with no args at task time
```

Typecheck: prefer project `tsc -p <touched-package>` or `tsc --noEmit` only when the milestone touches shared types; otherwise rely on eslint + scoped tests until milestone expansion.

## Python

```bash
ruff check <changed.py>
ruff format <changed.py>
# or: black <changed.py> && isort <changed.py>
mypy <changed packages>   # only if the project already uses mypy
pytest path/to/test_foo.py path/to/test_bar.py
```

## Go

```bash
gofmt -w <changed.go>
go vet <packages of changed files>
golangci-lint run <packages>   # if configured
go test <packages>             # package scope, not ./...
# Expand to ./... only at milestone if the module is small or CI requires it
```

## SQL

- Lint/format with the project tool if present (`sqlfluff lint <files>`, `pgformatter`, etc.).
- Prefer migration dry-run / plan commands the project already has; do not apply destructive migrations in review.
- Review for injection (parameterization), transactional boundaries, and index needs — see language-standards.

## HTML / CSS

```bash
pnpm exec prettier --write <changed.html/css>
# Optional: stylelint <changed.css>, axe/playwright smoke only for UI milestones
```

## Other common stacks (expand at milestone if present in diff)

| Stack | Format / lint (changed only) | Tests (scoped) |
|---|---|---|
| Rust | `rustfmt`, `cargo clippy -p <crate>` | `cargo test -p <crate>` |
| Java / Kotlin | spotless/ktlint on changed files | module test target |
| Swift | `swiftformat` / SwiftLint on changed | package tests |
| C# | `dotnet format` on changed | `dotnet test --filter` |
| Ruby | `rubocop` on changed | `rspec <files>` |
| PHP | `php-cs-fixer` on changed | `phpunit <tests>` |

## Confidence expansion order

1. Exact test files co-changed or named for the modules touched  
2. Sibling tests in the same directory/package  
3. Contract/integration tests that bind the milestone’s public interface  
4. Broader suite **only** after 1–3 are green and the milestone is otherwise ready  

## Anti-patterns

- `eslint .` / `prettier -w .` / `go test ./...` / `pytest` at repo root **during a task**
- Fixing hundreds of unrelated lint hits to “clean the tree”
- Deleting or skipping tests to pass
- Claiming full-suite green when only scoped tests ran

# Reference capture protocol (R2)

A reference capture is a set of pages from one source installation, plus observations, that a test may use as an oracle. It is accepted only when sealed.

## Sealing rules

- `schema` must be 1. Any other value is refused (`unsupported-schema`).
- `complete` must be true. An incomplete capture is refused (`incomplete-capture`).
- Every page listed in `files` must be readable. An unreadable page refuses the whole capture (`incomplete-capture:<path>`).
- Every page's bytes must match its recorded SHA-256. Any mismatch refuses the capture (`digest-mismatch:<path>`).
- Sealing only reads. It never writes a source and never repairs a capture.
- The seal digest is the SHA-256 of the capture's source, source digest, config digest and sorted page digests. Fixture IDs are the sorted keys of `observations`.

## What a capture is not

- A capture of the source game. Captured bytes do not establish the behavior of a live game.
- A substitute for a runtime observation. Live observations belong in a separate capture with its own witness.
- Permission to commit raw bytes. Only digests, identifiers and derived summaries belong in git. Raw exports stay in gitignored or temporary locations.

## Current evidence

The Create baseline is captured from a disposable profile on the operator's machine. Its server export has seed 20261128 and 12,302 active recipe IDs. The derived summary is the input for sealing; the raw export is not committed.

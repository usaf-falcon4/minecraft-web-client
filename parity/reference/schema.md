# Parity reference schema (R1)

Shared data contracts live in `src/parity/contracts.ts`. This note records the packet rules that R1 implements in `scripts/parity/sourcePacket.ts`.

## Source packets

- `buildSourcePacket(paths, readBytes)` takes relative source paths and a byte reader. It never writes.
- Paths are normalized to forward slashes. Empty, absolute, drive-qualified and `.`/`..` segments are rejected before any read (`invalid-path`). Duplicate normalized paths are rejected (`duplicate-path`).
- Each file is identified by the SHA-256 of its exact bytes. Keys are sorted by path.
- The packet digest is the SHA-256 of the sorted `path<TAB>digest<LF>` lines. Input order does not change it; changing one byte does.
- Digests are lowercase hex, 64 characters.

## Boundaries

- Raw source bytes are not committed. Packets record digests and paths only.
- Contract types carry no implementation. Per-service adapters stay in their owner files.
- Unknown metadata is kept as opaque bytes; decoders reject missing required fields and unsupported versions rather than discarding payloads.

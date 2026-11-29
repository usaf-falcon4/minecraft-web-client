// World schema migration (F4). Operates only on an in-memory copy of a world's files, never on the original.
// The synthetic fixture stores level.dat as JSON; real NBT handling belongs to the owner of the world reader.

const decoder = new TextDecoder()
const encoder = new TextEncoder()

export function migrateWorldFiles (
  files: Record<string, Uint8Array>,
  from: number,
  to: number,
): Record<string, Uint8Array> {
  if (from > to) throw new Error('downgrade-unsupported')
  const next: Record<string, Uint8Array> = {}
  for (const [name, bytes] of Object.entries(files)) next[name] = new Uint8Array(bytes)
  if (from < to) {
    const levelBytes = files['level.dat']
    if (!levelBytes) throw new Error('missing-level-dat')
    const meta = JSON.parse(decoder.decode(levelBytes)) as Record<string, unknown>
    next['level.dat'] = encoder.encode(JSON.stringify({ ...meta, schema: to }))
  }
  return next
}

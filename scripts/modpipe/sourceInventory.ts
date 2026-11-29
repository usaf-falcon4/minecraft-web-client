import { createHash } from 'crypto'
import JSZip from 'jszip'

const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

/** Inventory candidate names only; Java behavior and completeness cannot be inferred from filenames. */
export const inventoryArchive = async (bytes: Buffer, subject: string) => {
  if (!/^[\w-]+$/i.test(subject)) throw new Error('subject must contain only letters, digits, underscores or hyphens')
  const zip = await JSZip.loadAsync(bytes)
  const selected = Object.values(zip.files)
    .filter(entry => !entry.dir && entry.name.toLowerCase().includes(subject.toLowerCase()))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  const matches: Array<{ path: string, sha256: string }> = []
  // Decompress sequentially to avoid retaining all matching files in memory at once.
  for (const entry of selected) {
    // eslint-disable-next-line no-await-in-loop
    matches.push({ path: entry.name, sha256: digest(await entry.async('nodebuffer')) })
  }
  return {
    archiveSha256: digest(bytes),
    subject,
    matches,
    runtimeBehavior: 'unknown' as const,
    limitations: ['Filename matches are candidates, not a complete dependency list.', 'Java-generated models, animation, events and behavior require separate investigation and reference capture.'],
  }
}

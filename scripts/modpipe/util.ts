import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

export const sha256 = (data: Buffer | Uint8Array | string) => crypto.createHash('sha256').update(data).digest('hex')

/** Stable JSON: sorted object keys, 2-space indent, trailing newline. Needed for deterministic builds. */
export const stableStringify = (value: unknown) => `${JSON.stringify(sortKeys(value), undefined, 2)}\n`

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, sortKeys((value as Record<string, unknown>)[key])]))
  }
  return value
}

export const readJson = <T = unknown>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8'))

export const writeJson = (file: string, value: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, stableStringify(value), 'utf8')
}

export const listFilesRecursive = (root: string): string[] => {
  if (!fs.existsSync(root)) return []
  const out: string[] = []
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else out.push(full)
    }
  }
  walk(root)
  return out.sort()
}

/** Lenient JSON parse for Minecraft resources that ship comments or trailing commas. Returns undefined on failure. */
export const parseLooseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    try {
      const stripped = text.replace(/^\uFEFF/, '').replaceAll(/\/\*[\s\S]*?\*\//g, '').replaceAll(/^\s*\/\/.*$/gm, '').replaceAll(/,(\s*[}\]])/g, '$1')
      return JSON.parse(stripped)
    } catch {
      return undefined
    }
  }
}

export const todayStamp = (date = new Date()) => `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`

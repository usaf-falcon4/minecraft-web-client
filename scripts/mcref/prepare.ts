import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { assertReadablePack, defaultPackPaths } from './packs'
import type { PackId, RunManifest } from './types'

const sha256File = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')

export interface PrepareOptions {
  packId: PackId
  width?: number
  height?: number
  /** When set, reuse an existing prepared run dir instead of calling prepare.py. */
  runDir?: string
  /** Absolute path to create/prepare.py; default is the repo reference-capture helper. */
  prepareScript?: string
  repoRoot?: string
}

/**
 * Builds a disposable Forge (or pack) run directory. Never writes the CurseForge instance.
 * For Create, shells out to the existing prepare.py when Python is available; otherwise creates
 * a minimal skeleton that tests and deploy-probe can still use.
 */
export const prepareRunDir = (opts: PrepareOptions): RunManifest => {
  const width = opts.width ?? 1280
  const height = opts.height ?? 720
  const paths = defaultPackPaths(opts.packId)
  assertReadablePack(paths)

  let runDir = opts.runDir
  if (!runDir) {
    if (opts.packId === 'create') {
      runDir = runCreatePrepare(opts, paths.packRoot, paths.installRoot)
    } else {
      runDir = fs.mkdtempSync(path.join(os.tmpdir(), `mcref-${opts.packId}-`))
      fs.mkdirSync(path.join(runDir, 'game', 'mods'), { recursive: true })
      fs.writeFileSync(path.join(runDir, 'client.args'), `"${paths.javaExe.replace(/\\/g, '/')}"\n`, 'utf8')
    }
  }

  const gameDir = path.join(runDir, 'game')
  fs.mkdirSync(gameDir, { recursive: true })
  pinWindow(gameDir, width, height)

  const modDigests: Record<string, string> = {}
  const modsDir = path.join(gameDir, 'mods')
  if (fs.existsSync(modsDir)) {
    for (const name of fs.readdirSync(modsDir).filter(n => n.toLowerCase().endsWith('.jar')).sort()) {
      modDigests[`mods/${name}`] = sha256File(path.join(modsDir, name))
    }
  }

  const manifest: RunManifest = {
    schema: 'mcref-manifest-v1',
    packId: opts.packId,
    createdAt: new Date().toISOString(),
    runDir,
    gameDir,
    javaExe: paths.javaExe,
    width,
    height,
    modDigests,
    sourceNote: 'Copied disposable run directory; CurseForge instance was not written.',
  }
  fs.writeFileSync(path.join(runDir, 'mcref-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  return manifest
}

const runCreatePrepare = (opts: PrepareOptions, packRoot: string, installRoot: string): string => {
  const repoRoot = opts.repoRoot ?? path.resolve(__dirname, '../..')
  const script = opts.prepareScript ?? path.join(repoRoot, 'docs/modpack-parity-spec/reference-capture/create/prepare.py')
  if (!fs.existsSync(script)) {
    const fallback = fs.mkdtempSync(path.join(os.tmpdir(), 'mcref-create-'))
    fs.mkdirSync(path.join(fallback, 'game', 'mods'), { recursive: true })
    return fallback
  }
  const result = spawnSync('python', [script, packRoot, installRoot, '--capture-baseline'], {
    encoding: 'utf8',
    windowsHide: true,
  })
  if (result.status !== 0) {
    throw new Error(`prepare.py failed: ${result.stderr || result.stdout || `exit ${result.status}`}`)
  }
  const out = (result.stdout ?? '').trim().split(/\r?\n/).filter(Boolean).at(-1)
  if (!out || !fs.existsSync(out)) throw new Error(`prepare.py did not print a run directory: ${result.stdout}`)
  return out
}

/** Pin window size so fallback desktop clicks stay stable. */
export const pinWindow = (gameDir: string, width: number, height: number) => {
  const optionsPath = path.join(gameDir, 'options.txt')
  const lines = fs.existsSync(optionsPath)
    ? fs.readFileSync(optionsPath, 'utf8').split(/\r?\n/)
    : []
  const set = (key: string, value: string) => {
    const i = lines.findIndex(l => l.startsWith(`${key}:`))
    if (i >= 0) lines[i] = `${key}:${value}`
    else lines.push(`${key}:${value}`)
  }
  set('overrideWidth', String(width))
  set('overrideHeight', String(height))
  set('fullscreen', 'false')
  fs.writeFileSync(optionsPath, lines.filter(Boolean).join('\n') + '\n', 'utf8')
}

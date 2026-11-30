import fs from 'node:fs'
import path from 'node:path'
import type { CollectResult } from './types'

const copyIfExists = (src: string, dest: string, copied: string[]) => {
  if (!fs.existsSync(src)) return
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  if (fs.statSync(src).isDirectory()) {
    fs.cpSync(src, dest, { recursive: true })
  } else {
    fs.copyFileSync(src, dest)
  }
  copied.push(path.relative(path.dirname(dest), dest).replace(/\\/g, '/') || path.basename(dest))
}

/**
 * Copies logs, traces, manifest and crash reports into a gitignored collect directory.
 * Never copies the CurseForge source instance.
 */
export const collectRun = (runDir: string, outDir: string, traceDir?: string): CollectResult => {
  fs.mkdirSync(outDir, { recursive: true })
  const copied: string[] = []
  const game = path.join(runDir, 'game')

  copyIfExists(path.join(runDir, 'mcref-manifest.json'), path.join(outDir, 'mcref-manifest.json'), copied)
  copyIfExists(path.join(runDir, 'mcref.jvm.props'), path.join(outDir, 'mcref.jvm.props'), copied)
  copyIfExists(path.join(game, 'logs'), path.join(outDir, 'logs'), copied)
  copyIfExists(path.join(game, 'crash-reports'), path.join(outDir, 'crash-reports'), copied)
  if (traceDir) copyIfExists(traceDir, path.join(outDir, 'traces'), copied)

  fs.writeFileSync(path.join(outDir, 'collect.json'), JSON.stringify({
    schema: 'mcref-collect-v1',
    collectedAt: new Date().toISOString(),
    runDir,
    traceDir: traceDir ?? null,
    copied,
  }, null, 2) + '\n', 'utf8')
  copied.push('collect.json')
  return { outDir, copied }
}

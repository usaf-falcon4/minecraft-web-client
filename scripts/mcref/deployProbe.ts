import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export interface DeployResult {
  jar: string
  dest: string
  built: boolean
}

/**
 * Builds the Forge probe mod (`reobfJar`) and copies it into the disposable run's mods folder.
 * Does not touch the CurseForge instance.
 */
export const deployProbe = (opts: {
  runDir: string
  probeModDir?: string
  repoRoot?: string
  skipBuild?: boolean
}): DeployResult => {
  const repoRoot = opts.repoRoot ?? path.resolve(__dirname, '../..')
  const modDir = opts.probeModDir ?? path.join(repoRoot, 'scripts/geckolib-capture/mod')
  const modsDest = path.join(opts.runDir, 'game', 'mods')
  fs.mkdirSync(modsDest, { recursive: true })

  let jar: string | undefined
  let built = false

  if (!opts.skipBuild) {
    const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew'
    const hasWrapper = fs.existsSync(path.join(modDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew'))
    if (hasWrapper) {
      const result = spawnSync(gradlew, ['reobfJar', '--console=plain'], {
        cwd: modDir,
        encoding: 'utf8',
        shell: process.platform === 'win32',
        windowsHide: true,
      })
      if (result.status !== 0) {
        throw new Error(`gradle reobfJar failed: ${result.stderr || result.stdout || `exit ${result.status}`}`)
      }
      built = true
    }
  }

  const libs = path.join(modDir, 'build', 'libs')
  if (fs.existsSync(libs)) {
    const jars = fs.readdirSync(libs).filter(n => n.endsWith('.jar') && !n.includes('-sources') && !n.includes('-dev'))
    jar = jars.map(n => path.join(libs, n)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]
  }
  if (!jar || !fs.existsSync(jar)) {
    throw new Error(`probe jar not found under ${libs}; build the mod with reobfJar first`)
  }

  const dest = path.join(modsDest, path.basename(jar))
  fs.copyFileSync(jar, dest)
  return { jar, dest, built }
}

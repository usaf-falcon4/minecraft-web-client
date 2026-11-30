import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export interface GameTestPlan {
  schema: 'gametest-plan-v1'
  kind: 'runGameTestServer' | 'dedicated-nogui'
  workDir: string
  command: string[]
  structureFilter?: string
  notes: string[]
}

/**
 * Headless Forge GameTest / dedicated-server plans for Create 1.19.2 reference logic
 * (kinetics, recipes, loot, damage) that needs no window and no computer control.
 */
export const planGameTestServer = (opts: {
  gradlew: string
  modProjectDir: string
  structureFilter?: string
}): GameTestPlan => {
  if (!fs.existsSync(opts.gradlew) && !fs.existsSync(path.join(opts.modProjectDir, 'gradlew.bat'))) {
    // Still emit a plan so agents can see the intended command before the wrapper exists.
  }
  const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew'
  const args = ['runGameTestServer', '--console=plain']
  if (opts.structureFilter) args.push(`-PstructureFilter=${opts.structureFilter}`)
  return {
    schema: 'gametest-plan-v1',
    kind: 'runGameTestServer',
    workDir: opts.modProjectDir,
    command: [gradlew, ...args],
    structureFilter: opts.structureFilter,
    notes: [
      'Requires ForgeGradle GameTest setup in the probe/mod project.',
      'Exit code is the test result; capture logs under build/gametest.',
      'Prefer this over the GUI client for server-authoritative Create kinetics and recipes.',
    ],
  }
}

export const planDedicatedServer = (opts: {
  javaExe: string
  serverJar: string
  workDir: string
  rconPassword?: string
}): GameTestPlan => {
  fs.mkdirSync(opts.workDir, { recursive: true })
  const props = path.join(opts.workDir, 'server.properties')
  if (!fs.existsSync(props)) {
    const lines = [
      'online-mode=false',
      'spawn-protection=0',
      'max-players=4',
      'level-name=world',
      'motd=mcref dedicated oracle',
    ]
    if (opts.rconPassword) {
      lines.push('enable-rcon=true', 'rcon.port=25575', `rcon.password=${opts.rconPassword}`)
    }
    fs.writeFileSync(props, lines.join('\n') + '\n', 'utf8')
  }
  const eula = path.join(opts.workDir, 'eula.txt')
  if (!fs.existsSync(eula)) fs.writeFileSync(eula, 'eula=true\n', 'utf8')
  return {
    schema: 'gametest-plan-v1',
    kind: 'dedicated-nogui',
    workDir: opts.workDir,
    command: [opts.javaExe, '-jar', opts.serverJar, 'nogui'],
    notes: [
      'Drive long or world-scale runs over RCON/stdin; observer mods write gzip JSON snapshots.',
      'Never point this at the CurseForge instance folder; use a disposable workDir.',
    ],
  }
}

export const runPlan = (plan: GameTestPlan, dryRun = true) => {
  if (dryRun) return { ok: true, dryRun: true, command: plan.command, cwd: plan.workDir }
  const [cmd, ...args] = plan.command
  const result = spawnSync(cmd!, args, {
    cwd: plan.workDir,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    windowsHide: true,
  })
  return { ok: result.status === 0, dryRun: false, status: result.status, stdout: result.stdout, stderr: result.stderr }
}

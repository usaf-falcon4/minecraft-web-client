import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { buildReferenceLock, writeReferenceLock } from './referenceLock'

export interface VanillaOraclePlan {
  schema: 'vanilla-oracle-plan-v1'
  version: '1.21.4'
  javaExe: string
  serverJar: string
  workDir: string
  dataGenArgs: string[]
  serverArgs: string[]
  notes: string[]
}

/**
 * Build a runnable plan for the ENV-A/B vanilla 1.21.4 oracle.
 * Does not download jars; requires local paths. Data-gen produces reports/;
 * a seeded dedicated server pre-generates chunks that regionRead can inspect.
 */
export const planVanillaOracle = (opts: {
  javaExe: string
  serverJar: string
  workDir: string
  seed?: string
}): VanillaOraclePlan => {
  if (!fs.existsSync(opts.javaExe)) throw new Error(`java missing: ${opts.javaExe}`)
  if (!fs.existsSync(opts.serverJar)) throw new Error(`server jar missing: ${opts.serverJar}`)
  const seed = opts.seed ?? '20261128'
  return {
    schema: 'vanilla-oracle-plan-v1',
    version: '1.21.4',
    javaExe: opts.javaExe,
    serverJar: opts.serverJar,
    workDir: opts.workDir,
    dataGenArgs: ['-DbundlerMainClass=net.minecraft.data.Main', '-jar', opts.serverJar, '--reports', '--server', '--output', path.join(opts.workDir, 'generated')],
    serverArgs: ['-jar', opts.serverJar, 'nogui'],
    notes: [
      `Set level-seed=${seed} in server.properties before first run.`,
      'Admit jar digests with referenceLock before treating outputs as oracle evidence.',
      'Flying Squid / e2e/minecraft-server.mjs is not a vanilla oracle.',
    ],
  }
}

export const admitVanillaJar = (outLock: string, serverJar: string, extras: Record<string, string> = {}) => {
  const lock = buildReferenceLock({
    target: 'vanilla-1.21.4',
    artifacts: { serverJar, ...extras },
    capabilities: ['data-gen-reports', 'dedicated-server', 'region-read'],
  })
  writeReferenceLock(outLock, lock)
  return lock
}

/** Optional: run data-gen when the environment has the jar. Returns stdout/stderr summary. */
export const runDataGen = (plan: VanillaOraclePlan, dryRun = true) => {
  fs.mkdirSync(plan.workDir, { recursive: true })
  if (dryRun) {
    return { ok: true, dryRun: true, command: [plan.javaExe, ...plan.dataGenArgs] }
  }
  const result = spawnSync(plan.javaExe, plan.dataGenArgs, {
    cwd: plan.workDir,
    encoding: 'utf8',
    windowsHide: true,
  })
  return {
    ok: result.status === 0,
    dryRun: false,
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  }
}

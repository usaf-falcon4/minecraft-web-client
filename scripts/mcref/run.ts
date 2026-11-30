import { spawn, type ChildProcess } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { acquireLock, type LockHandle } from './lock'
import { stopInstances } from './stop'
import type { RunManifest, RunResult } from './types'

export interface RunOptions {
  runDir: string
  scenarioPath: string
  outDir: string
  timeoutSeconds?: number
  /** Dry-run: validate paths and write JVM props file without starting Java. */
  dryRun?: boolean
  onLog?: (line: string) => void
}

const sleep = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms) })

const readManifest = (runDir: string): RunManifest => {
  const file = path.join(runDir, 'mcref-manifest.json')
  if (!fs.existsSync(file)) throw new Error(`missing mcref-manifest.json in ${runDir}; run mcref prepare first`)
  return JSON.parse(fs.readFileSync(file, 'utf8')) as RunManifest
}

const listCrashReports = (gameDir: string): string[] => {
  const dir = path.join(gameDir, 'crash-reports')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter(n => n.endsWith('.txt')).map(n => path.join(dir, n))
}

const tailNewLines = (file: string, offset: { value: number }, onLog?: (line: string) => void) => {
  if (!onLog || !fs.existsSync(file)) return
  const stat = fs.statSync(file)
  if (stat.size <= offset.value) return
  const fd = fs.openSync(file, 'r')
  try {
    const buf = Buffer.alloc(stat.size - offset.value)
    fs.readSync(fd, buf, 0, buf.length, offset.value)
    offset.value = stat.size
    for (const line of buf.toString('utf8').split(/\r?\n/).filter(Boolean)) onLog(line)
  } finally {
    fs.closeSync(fd)
  }
}

/**
 * Starts the prepared client with scenario queue + out JVM properties, waits for DONE/ERROR.txt,
 * always stops the instance, and releases the single-instance lock.
 */
export const runScenario = async (opts: RunOptions): Promise<RunResult> => {
  const timeoutSeconds = opts.timeoutSeconds ?? 600
  if (!fs.existsSync(opts.scenarioPath)) {
    return { ok: false, exitCode: 3, reason: `scenario not found: ${opts.scenarioPath}` }
  }
  let lock: LockHandle | undefined
  try {
    lock = acquireLock()
  } catch (err) {
    return { ok: false, exitCode: 3, reason: err instanceof Error ? err.message : String(err) }
  }

  const cleanup = () => {
    stopInstances(30)
    lock?.release()
  }

  try {
    const manifest = readManifest(opts.runDir)
    fs.mkdirSync(opts.outDir, { recursive: true })
    const argsFile = path.join(opts.runDir, 'client.args')
    if (!fs.existsSync(argsFile)) {
      cleanup()
      return { ok: false, exitCode: 3, reason: `client.args missing in ${opts.runDir}` }
    }

    const props = [
      `-Dgeckolibcapture.queue=${path.resolve(opts.scenarioPath)}`,
      `-Dgeckolibcapture.out=${path.resolve(opts.outDir)}`,
      `-Dmcref.scenario=${path.resolve(opts.scenarioPath)}`,
      `-Dmcref.out=${path.resolve(opts.outDir)}`,
    ]
    const propsFile = path.join(opts.runDir, 'mcref.jvm.props')
    fs.writeFileSync(propsFile, props.join('\n') + '\n', 'utf8')

    if (opts.dryRun) {
      cleanup()
      return {
        ok: true,
        exitCode: 0,
        reason: 'dry-run: lock acquired, props written, instance not started',
        runDir: opts.runDir,
        outDir: opts.outDir,
      }
    }

    stopInstances(15)
    const child: ChildProcess = spawn(manifest.javaExe, [
      ...props,
      `@${argsFile}`,
    ], {
      cwd: path.join(opts.runDir, 'game'),
      detached: false,
      stdio: 'ignore',
      windowsHide: false,
    })

    const logFile = path.join(opts.runDir, 'game', 'logs', 'latest.log')
    const logOffset = { value: 0 }
    const donePath = path.join(opts.outDir, 'DONE')
    const errorPath = path.join(opts.outDir, 'ERROR.txt')
    const deadline = Date.now() + timeoutSeconds * 1000

    while (Date.now() < deadline) {
      tailNewLines(logFile, logOffset, opts.onLog)
      if (fs.existsSync(errorPath)) {
        const errorText = fs.readFileSync(errorPath, 'utf8').trim()
        cleanup()
        return {
          ok: false,
          exitCode: 1,
          reason: 'scenario failed',
          runDir: opts.runDir,
          outDir: opts.outDir,
          pid: child.pid,
          errorPath,
          errorText,
          crashReports: listCrashReports(path.join(opts.runDir, 'game')),
        }
      }
      if (fs.existsSync(donePath)) {
        cleanup()
        return {
          ok: true,
          exitCode: 0,
          reason: 'DONE',
          runDir: opts.runDir,
          outDir: opts.outDir,
          pid: child.pid,
          donePath,
          crashReports: listCrashReports(path.join(opts.runDir, 'game')),
        }
      }
      if (child.exitCode !== null && !fs.existsSync(donePath)) {
        const crashes = listCrashReports(path.join(opts.runDir, 'game'))
        cleanup()
        return {
          ok: false,
          exitCode: crashes.length ? 2 : 1,
          reason: crashes.length ? 'client crashed' : `client exited early with code ${child.exitCode}`,
          runDir: opts.runDir,
          outDir: opts.outDir,
          pid: child.pid,
          crashReports: crashes,
        }
      }
      await sleep(500)
    }

    cleanup()
    return {
      ok: false,
      exitCode: 2,
      reason: `timeout after ${timeoutSeconds}s`,
      runDir: opts.runDir,
      outDir: opts.outDir,
      pid: child.pid,
      crashReports: listCrashReports(path.join(opts.runDir, 'game')),
    }
  } catch (err) {
    cleanup()
    return { ok: false, exitCode: 1, reason: err instanceof Error ? err.message : String(err), runDir: opts.runDir, outDir: opts.outDir }
  }
}

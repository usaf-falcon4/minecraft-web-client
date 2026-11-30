#!/usr/bin/env node
import { parseArgs } from 'node:util'
import path from 'node:path'
import { collectRun } from './collect'
import { deployProbe } from './deployProbe'
import { parsePackId } from './packs'
import { prepareRunDir } from './prepare'
import { runScenario } from './run'
import { stopInstances } from './stop'
import type { McRefExitCode } from './types'

const HELP = `mcref: prepare, run and collect disposable Minecraft reference clients.

  mcref prepare --pack create|voltz|vanilla-1.21.4 [--width N] [--height N] [--json]
  mcref deploy-probe --run-dir <dir> [--skip-build] [--json]
  mcref run --run-dir <dir> --scenario <file> --out <dir> [--timeout S] [--dry-run] [--json]
  mcref stop [--timeout S] [--json]
  mcref collect --run-dir <dir> --out <dir> [--traces <dir>] [--json]

Exit codes: 0 ok, 1 scenario/runtime failure, 2 crash/timeout, 3 usage.
CurseForge instance folders are never written; prepare copies into %TEMP%.
`

const print = (json: boolean, value: unknown) => {
  if (json) console.log(JSON.stringify(value, null, 2))
  else if (typeof value === 'string') console.log(value)
  else console.log(JSON.stringify(value, null, 2))
}

const main = async () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      pack: { type: 'string' },
      width: { type: 'string' },
      height: { type: 'string' },
      'run-dir': { type: 'string' },
      scenario: { type: 'string' },
      out: { type: 'string' },
      traces: { type: 'string' },
      timeout: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      'skip-build': { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })

  const cmd = positionals[0]
  if (values.help || !cmd) {
    console.log(HELP)
    process.exitCode = values.help ? 0 : 3
    return
  }

  try {
    if (cmd === 'prepare') {
      const manifest = prepareRunDir({
        packId: parsePackId(values.pack),
        width: values.width ? Number(values.width) : undefined,
        height: values.height ? Number(values.height) : undefined,
      })
      print(!!values.json, values.json ? manifest : `prepared ${manifest.runDir}`)
      return
    }
    if (cmd === 'deploy-probe') {
      if (!values['run-dir']) throw new Error('--run-dir is required')
      const result = deployProbe({ runDir: values['run-dir'], skipBuild: values['skip-build'] })
      print(!!values.json, result)
      return
    }
    if (cmd === 'run') {
      if (!values['run-dir'] || !values.scenario || !values.out) throw new Error('--run-dir, --scenario and --out are required')
      const result = await runScenario({
        runDir: path.resolve(values['run-dir']),
        scenarioPath: path.resolve(values.scenario),
        outDir: path.resolve(values.out),
        timeoutSeconds: values.timeout ? Number(values.timeout) : undefined,
        dryRun: values['dry-run'],
        onLog: values.json ? undefined : line => console.error(line),
      })
      print(!!values.json, result)
      process.exitCode = result.exitCode
      return
    }
    if (cmd === 'stop') {
      const result = stopInstances(values.timeout ? Number(values.timeout) : 45)
      print(!!values.json, result)
      return
    }
    if (cmd === 'collect') {
      if (!values['run-dir'] || !values.out) throw new Error('--run-dir and --out are required')
      const result = collectRun(path.resolve(values['run-dir']), path.resolve(values.out), values.traces ? path.resolve(values.traces) : undefined)
      print(!!values.json, result)
      return
    }
    throw new Error(`unknown command ${cmd}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (values.json) print(true, { ok: false, exitCode: 3 as McRefExitCode, reason: message })
    else console.error(message)
    process.exitCode = 3
  }
}

main()

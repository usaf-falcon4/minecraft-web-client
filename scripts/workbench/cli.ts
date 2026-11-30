#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { buildDispatchPacket } from './dispatch'
import { acquireLease, loadLeases, releaseLease, staleLeases } from './leases'
import { progressCardFromJob } from '../parity/progressCard'
import { validateFindingsLedger, validateStateMarkdown } from './validateState'
import { ensureWorktree, planWorktree } from './worktree'

const HELP = `workbench: validate durable state, leases, worktrees and progress cards.

  workbench validate-state --file <STATE.md> [--findings <FINDINGS.md>] [--json]
  workbench lease acquire --workbench <dir> --path <rel> --owner <id> --task <id> [--json]
  workbench lease release --workbench <dir> --path <rel> --owner <id> [--json]
  workbench lease list --workbench <dir> [--stale-ms N] [--json]
  workbench worktree plan --project-root <repo> --name <name> [--branch b] [--base main] [--create] [--json]
  workbench dispatch --project p --task t --agent a --worktree path --branch b --entry file --stop text [--json]
  workbench card --job <job.json> [--registered N] [--accepted N] [--blocker text] [--json]
`

const print = (json: boolean, value: unknown) => {
  console.log(json || typeof value !== 'string' ? JSON.stringify(value, null, 2) : value)
}

const main = () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      file: { type: 'string' },
      findings: { type: 'string' },
      workbench: { type: 'string' },
      path: { type: 'string' },
      owner: { type: 'string' },
      task: { type: 'string' },
      'stale-ms': { type: 'string' },
      'project-root': { type: 'string' },
      name: { type: 'string' },
      branch: { type: 'string' },
      base: { type: 'string' },
      create: { type: 'boolean', default: false },
      project: { type: 'string' },
      agent: { type: 'string' },
      worktree: { type: 'string' },
      entry: { type: 'string' },
      stop: { type: 'string' },
      job: { type: 'string' },
      registered: { type: 'string' },
      accepted: { type: 'string' },
      blocker: { type: 'string', multiple: true },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })

  const cmd = positionals[0]
  const sub = positionals[1]
  if (!cmd || values.help) {
    console.log(HELP)
    process.exitCode = cmd ? 0 : 3
    return
  }

  try {
    if (cmd === 'validate-state') {
      if (!values.file) throw new Error('--file is required')
      const state = validateStateMarkdown(values.file)
      const findings = values.findings ? validateFindingsLedger(values.findings) : undefined
      const ok = state.ok && (findings ? findings.ok : true)
      print(!!values.json, { ok, state, findings })
      process.exitCode = ok ? 0 : 1
      return
    }
    if (cmd === 'lease' && sub === 'acquire') {
      if (!values.workbench || !values.path || !values.owner || !values.task) throw new Error('--workbench --path --owner --task required')
      print(!!values.json, acquireLease(values.workbench, { path: values.path, owner: values.owner, task: values.task }))
      return
    }
    if (cmd === 'lease' && sub === 'release') {
      if (!values.workbench || !values.path || !values.owner) throw new Error('--workbench --path --owner required')
      releaseLease(values.workbench, values.path, values.owner)
      print(!!values.json, { ok: true })
      return
    }
    if (cmd === 'lease' && sub === 'list') {
      if (!values.workbench) throw new Error('--workbench required')
      const leases = loadLeases(values.workbench)
      const stale = values['stale-ms'] ? staleLeases(values.workbench, Number(values['stale-ms'])) : []
      print(!!values.json, { ...leases, stale })
      return
    }
    if (cmd === 'worktree' && sub === 'plan') {
      if (!values['project-root'] || !values.name) throw new Error('--project-root and --name required')
      const plan = planWorktree({
        projectRoot: values['project-root'],
        name: values.name,
        branch: values.branch,
        baseBranch: values.base,
      })
      print(!!values.json, values.create ? ensureWorktree(plan, false) : ensureWorktree(plan, true))
      return
    }
    if (cmd === 'dispatch') {
      if (!values.project || !values.task || !values.agent || !values.worktree || !values.branch || !values.entry || !values.stop) {
        throw new Error('--project --task --agent --worktree --branch --entry --stop required')
      }
      print(!!values.json, buildDispatchPacket({
        project: values.project,
        task: values.task,
        agent: values.agent,
        worktree: values.worktree,
        branch: values.branch,
        entryFile: values.entry,
        stopCondition: values.stop,
      }))
      return
    }
    if (cmd === 'card') {
      if (!values.job) throw new Error('--job required')
      const card = progressCardFromJob(values.job, {
        registeredCount: values.registered ? Number(values.registered) : 0,
        acceptedCount: values.accepted ? Number(values.accepted) : 0,
        blockers: values.blocker ?? [],
      })
      print(!!values.json, card)
      return
    }
    throw new Error(`unknown command ${cmd}${sub ? ` ${sub}` : ''}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (values.json) print(true, { ok: false, reason: message })
    else console.error(message)
    process.exitCode = 3
  }
}

main()

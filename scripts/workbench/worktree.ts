import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export interface WorktreePlan {
  projectRoot: string
  worktreePath: string
  branch: string
  baseBranch: string
  created: boolean
  notes: string[]
}

/**
 * Plan or create a project-local worktree under `<repo>/.worktrees/<name>/`.
 * Never uses a global or sibling directory.
 */
export const planWorktree = (opts: {
  projectRoot: string
  name: string
  branch?: string
  baseBranch?: string
}): WorktreePlan => {
  const root = path.resolve(opts.projectRoot)
  const worktrees = path.join(root, '.worktrees')
  const worktreePath = path.join(worktrees, opts.name)
  if (!worktreePath.startsWith(worktrees)) throw new Error('worktree path escaped .worktrees/')
  const branch = opts.branch ?? `codex/feature/${opts.name}`
  const baseBranch = opts.baseBranch ?? 'main'
  return {
    projectRoot: root,
    worktreePath,
    branch,
    baseBranch,
    created: fs.existsSync(worktreePath),
    notes: [
      'Worktrees must live inside the primary project .worktrees/ directory.',
      'Do not develop on main; attach a branch before editing a detached checkout.',
    ],
  }
}

export const ensureWorktree = (plan: WorktreePlan, dryRun = true) => {
  fs.mkdirSync(path.join(plan.projectRoot, '.worktrees'), { recursive: true })
  if (plan.created) return { ...plan, dryRun, action: 'exists' as const }
  const args = ['worktree', 'add', '-b', plan.branch, plan.worktreePath, plan.baseBranch]
  if (dryRun) return { ...plan, dryRun: true, action: 'would-create' as const, command: ['git', ...args] }
  const result = spawnSync('git', args, { cwd: plan.projectRoot, encoding: 'utf8', windowsHide: true })
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || `git worktree failed (${result.status})`)
  return { ...plan, dryRun: false, action: 'created' as const, created: true }
}

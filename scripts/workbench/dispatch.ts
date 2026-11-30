export interface DispatchPacket {
  schema: 'workbench-dispatch-v1'
  project: string
  task: string
  agent: string
  worktree: string
  branch: string
  baselineSha?: string
  leasedFiles: string[]
  entryFile: string
  stopCondition: string
  createdAt: string
}

/** Emit a harness sibling-dispatch packet when the orchestrator cannot spawn agents itself. */
export const buildDispatchPacket = (opts: {
  project: string
  task: string
  agent: string
  worktree: string
  branch: string
  baselineSha?: string
  leasedFiles?: string[]
  entryFile: string
  stopCondition: string
}): DispatchPacket => ({
  schema: 'workbench-dispatch-v1',
  project: opts.project,
  task: opts.task,
  agent: opts.agent,
  worktree: opts.worktree,
  branch: opts.branch,
  baselineSha: opts.baselineSha,
  leasedFiles: opts.leasedFiles ?? [],
  entryFile: opts.entryFile,
  stopCondition: opts.stopCondition,
  createdAt: new Date().toISOString(),
})

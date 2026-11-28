import type { CheckModule, RawFailure } from '../types'

export const overlaps: CheckModule = {
  id: 'overlap-precedence',
  tier: 'exact',
  dimension: 'overlaps',
  description: 'Every extracted path shared with another container has a recorded precedence decision naming this container as winner.',
  run (ctx) {
    const failures: RawFailure[] = []
    const { container } = ctx.job.selection
    const shared = ctx.overlaps.filter(o => o.containers.includes(container) && ctx.extracted.has(o.path))
    for (const overlap of shared) {
      const decision = ctx.job.precedence.find(p => p.path === overlap.path)
      if (!decision) failures.push({ subject: overlap.path, message: `shared with ${overlap.containers.filter(c => c !== container).join(', ')}; no precedence decision recorded in job.json` })
      else if (!overlap.containers.includes(decision.winner)) failures.push({ subject: overlap.path, message: `precedence winner ${decision.winner} is not one of the containers holding this path` })
      else if (decision.winner !== container) failures.push({ subject: overlap.path, message: `precedence winner is ${decision.winner}; remove this path from the batch` })
    }
    return { denominator: shared.length, failures }
  },
}

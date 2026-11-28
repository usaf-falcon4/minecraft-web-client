import type { CheckModule } from '../types'

export const determinism: CheckModule = {
  id: 'determinism',
  tier: 'exact',
  dimension: 'determinism',
  description: 'Two independent builds of the same job produce an identical build digest and file list.',
  run (ctx) {
    const first = ctx.build().buildInfo
    const second = ctx.build().buildInfo
    const failures = [] as Array<{ subject: string, message: string }>
    if (first.buildDigest !== second.buildDigest) failures.push({ subject: 'buildDigest', message: `${first.buildDigest} != ${second.buildDigest}` })
    const firstFiles = first.files.map(f => `${f.path}:${f.sha256}`).join('\n')
    const secondFiles = second.files.map(f => `${f.path}:${f.sha256}`).join('\n')
    if (firstFiles !== secondFiles) failures.push({ subject: 'files', message: 'file lists differ between builds' })
    return { denominator: 2, failures }
  },
}

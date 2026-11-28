import fs from 'fs'
import { hasPlaceholders, jobFiles, listJobIds, loadJob, loadReview } from '../jobs'
import { paths } from '../paths'
import { renderTemplate } from '../templates'

const LESSONS_START = '<!-- modpipe:lessons:start -->'
const LESSONS_END = '<!-- modpipe:lessons:end -->'
export const PROMOTION_THRESHOLD = 2

/** Worker: creates reflection.md (prefilled with the judge's findings) after review, then regenerates LESSONS.md. */
export const reflectJob = (jobId: string) => {
  const job = loadJob(jobId)
  const review = loadReview(jobId)
  if (!review || !['accepted', 'rejected'].includes(job.status)) throw new Error('reflect runs after the judge verdict (review.json + modpipe review verify)')
  const file = jobFiles(jobId).reflection
  if (!fs.existsSync(file)) {
    const findings = review.findings.length
      ? review.findings.map(f => `- [${f.category}] (${f.severity}) ${f.subject}: ${f.message}`).join('\n')
      : '- none reported'
    fs.writeFileSync(file, renderTemplate('reflection', { jobId, verdict: review.verdict, findings }), 'utf8')
  }
  const lessons = regenerateLessons()
  return { file, needsEditing: hasPlaceholders(file), lessons }
}

const proposalsOf = (jobId: string) => {
  const file = jobFiles(jobId).reflection
  if (!fs.existsSync(file) || hasPlaceholders(file)) return []
  const text = fs.readFileSync(file, 'utf8')
  const section = text.split(/^## Proposed improvements\s*$/m)[1] ?? ''
  return section.split(/\r?\n/).map(l => l.trim()).filter(l => /^- \[\w+]/.test(l))
}

/** Rebuilds the generated section of LESSONS.md from every reviewed job. */
export const regenerateLessons = () => {
  const categoryJobs = new Map<string, Set<string>>()
  const proposals: string[] = []
  for (const id of listJobIds()) {
    const review = loadReview(id)
    if (!review) continue
    for (const finding of review.findings) {
      const set = categoryJobs.get(finding.category) ?? new Set()
      set.add(id)
      categoryJobs.set(finding.category, set)
    }
    for (const proposal of proposalsOf(id)) proposals.push(`${proposal} (${id})`)
  }

  const rows = [...categoryJobs].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))
  const mustPromote = rows.filter(([, jobs]) => jobs.size >= PROMOTION_THRESHOLD)
  const generated = [
    LESSONS_START,
    '',
    '### Finding categories across jobs',
    '',
    rows.length ? '| Category | Jobs | Count | Must promote |\n|---|---|---|---|' : '_No reviewed jobs yet._',
    ...rows.map(([category, jobs]) => `| ${category} | ${[...jobs].join(', ')} | ${jobs.size} | ${jobs.size >= PROMOTION_THRESHOLD ? 'yes' : 'no'} |`),
    '',
    '### Promotion queue',
    '',
    mustPromote.length
      ? mustPromote.map(([category]) => `- [ ] \`${category}\` seen in ${PROMOTION_THRESHOLD}+ jobs: turn it into a validator check, CLI flag or skill edit, then link the change here.`).join('\n')
      : '_Nothing has reached the promotion threshold._',
    '',
    '### Proposed improvements from reflections',
    '',
    proposals.length ? proposals.join('\n') : '_None yet._',
    '',
    LESSONS_END,
  ].join('\n')

  const file = paths.lessonsFile
  const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '# Modpack porting lessons\n\n'
  const next = existing.includes(LESSONS_START)
    ? existing.replace(new RegExp(`${LESSONS_START}[\\s\\S]*?${LESSONS_END}`), generated)
    : `${existing.trimEnd()}\n\n${generated}\n`
  fs.writeFileSync(file, next, 'utf8')
  return { categories: rows.length, mustPromote: mustPromote.map(([c]) => c), proposals: proposals.length }
}

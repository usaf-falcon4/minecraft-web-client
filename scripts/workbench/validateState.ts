import fs from 'node:fs'
import path from 'node:path'

export interface StateValidation {
  file: string
  ok: boolean
  missing: string[]
  warnings: string[]
}

const REQUIRED_HEADINGS = [
  '## Identity and authority',
  '## Task and milestone ledger',
  '## Project review gates',
  '## Blockers and resources',
  '## Release and continuation',
]

const REQUIRED_BULLETS = [
  'Project ID / goal:',
  'Spec / plan / roadmap:',
  'Harness / orchestrator owner:',
  'Authorization scope',
  'Project branch / baseline SHA',
  'Finding ledger:',
  '**NEXT:**',
]

/** Validate a workbench STATE.md against the prepare-new-workbench template fields. */
export const validateStateMarkdown = (file: string): StateValidation => {
  if (!fs.existsSync(file)) {
    return { file, ok: false, missing: ['file does not exist'], warnings: [] }
  }
  const text = fs.readFileSync(file, 'utf8')
  const missing: string[] = []
  const warnings: string[] = []
  for (const heading of REQUIRED_HEADINGS) {
    if (!text.includes(heading)) missing.push(`missing heading ${heading}`)
  }
  for (const bullet of REQUIRED_BULLETS) {
    if (!text.includes(bullet)) missing.push(`missing field ${bullet}`)
  }
  if (/TODO|TBD|unknown/i.test(text)) warnings.push('contains TODO/TBD/unknown placeholders')
  if (!text.includes('FINDINGS.md')) warnings.push('finding ledger path FINDINGS.md not mentioned')
  return { file: path.resolve(file), ok: missing.length === 0, missing, warnings }
}

export const validateFindingsLedger = (file: string): StateValidation => {
  if (!fs.existsSync(file)) {
    return { file, ok: false, missing: ['FINDINGS.md does not exist'], warnings: [] }
  }
  const text = fs.readFileSync(file, 'utf8')
  const missing: string[] = []
  for (const col of ['ID', 'severity', 'owner', 'resolution']) {
    if (!text.toLowerCase().includes(col.toLowerCase())) missing.push(`ledger missing ${col} column/field`)
  }
  return { file: path.resolve(file), ok: missing.length === 0, missing, warnings: [] }
}

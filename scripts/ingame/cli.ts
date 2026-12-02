import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { DEMO_SUBJECTS, runLadder } from './slice'

const out = process.argv[2] ?? '.tmp/ingame-ledger.json'
const { cards, world } = runLadder()
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify({ feature: world.feature, steps: world.steps, placed: world.placed, cards }, null, 2))
const inGame = cards.filter(card => card.status === 'in-game').map(card => card.id)
const blocked = cards.filter(card => card.status === 'needs-trace').map(card => card.id)
console.log(`wrote ${out}`)
console.log(`in-game (${inGame.length}): ${inGame.join(', ')}`)
console.log(`needs-trace (${blocked.length}): ${blocked.join(', ')}`)
console.log(`subjects ${DEMO_SUBJECTS.length}`)

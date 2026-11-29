import { Vec3 } from 'vec3'
import { displayClientChat } from './botUtils'
import { miscUiState } from './globalState'

const allowedBlocks = new Set(['oak_planks', 'oak_log', 'cobblestone', 'glass', 'bricks', 'stone', 'dirt', 'grass_block', 'torch'])
type Point = { x: number, y: number, z: number }
type Action = { kind: 'fill' | 'villager', block: string, from: Point, to: Point }
/** The request Pip is answering. `/ai stop` aborts and forgets it, which frees Pip for the next one. */
let pending: AbortController | undefined
/** Blocks are being placed. That cannot be stopped halfway, so a new request waits for it. */
let building = false
let awaitingReply = false
let conversationBot: typeof bot | undefined
let history: Array<{ role: 'user' | 'assistant', content: string }> = []

export function handlePipReply (message: string): boolean {
  if (!awaitingReply || message.startsWith('/') || !miscUiState.singleplayer || miscUiState.wanOpened || conversationBot !== bot) return false
  void runBuildingAssistant([message])
  return true
}

function isPoint (point: unknown): point is Point {
  if (!point || typeof point !== 'object') return false
  const p = point as Point
  return Number.isInteger(p.x) && Math.abs(p.x) <= 12 && Number.isInteger(p.y) && p.y >= 0 && p.y <= 12 && Number.isInteger(p.z) && Math.abs(p.z) <= 12
}

function validateActions (value: unknown): Action[] {
  if (!Array.isArray(value) || value.length > 32) throw new Error('The build plan was not valid.')
  let count = 0
  let villagers = 0
  for (const item of value) {
    if (!item || !['fill', 'villager'].includes(item.kind) || !allowedBlocks.has(item.block) || !isPoint(item.from) || !isPoint(item.to)) throw new Error('The build plan was not valid.')
    if (item.kind === 'villager') villagers++
    else count += (Math.abs(item.from.x - item.to.x) + 1) * (Math.abs(item.from.y - item.to.y) + 1) * (Math.abs(item.from.z - item.to.z) + 1)
  }
  if (count > 2000 || villagers > 4) throw new Error('That build is too large. Try a smaller idea.')
  return value as Action[]
}

export async function runBuildingAssistant (args: string[]) {
  const message = args.join(' ').trim().replaceAll(/^"|"$/g, '')
  if (message.toLowerCase() === 'stop' || message.toLowerCase() === 'reset') {
    pending?.abort()
    pending = undefined
    awaitingReply = false
    history = []
    displayClientChat('Pip: Chat closed. Use /ai whenever you need me.')
    return
  }
  if (pending || building) { displayClientChat('Pip: I am still working on your last idea.'); return }
  if (!message || message.length > 600) { displayClientChat('Pip: Try /ai build a small house'); return }
  if (!miscUiState.singleplayer || miscUiState.wanOpened || !localServer || !bot?.entity) { displayClientChat('Pip only builds in your own private single-player world.'); return }
  if (conversationBot !== bot) { conversationBot = bot; history = []; awaitingReply = false }
  const request = new AbortController()
  pending = request
  const stopped = () => pending !== request
  const timeout = setTimeout(() => request.abort(new Error('Pip took too long to answer. Please try again.')), 55_000)
  let placing = false
  // Chat typed while Pip is thinking is ordinary chat, not another answer.
  awaitingReply = false
  displayClientChat('Pip: Thinking about your idea...')
  try {
    const response = await fetch('/api/demos/opencraft-ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, history }), signal: request.signal })
    const result: unknown = await response.json().catch(() => undefined)
    if (stopped()) return
    // Timed out while the answer was still arriving.
    if (request.signal.aborted) throw request.signal.reason
    if (!result || typeof result !== 'object') throw new Error(response.ok ? 'Pip could not make a plan.' : 'Pip is not available: the AI service did not answer.')
    const plan = result as { error?: string, reply?: string, actions?: unknown }
    if (!response.ok) throw new Error(typeof plan.error === 'string' ? plan.error : 'Pip could not make a plan.')
    const actions = validateActions(plan.actions)
    const reply = String(plan.reply || 'Tell me more about your idea.').slice(0, 500)
    const remember = () => { history = [...history, { role: 'user' as const, content: message }, { role: 'assistant' as const, content: reply }].slice(-6) }
    awaitingReply = actions.length === 0 && reply.trim().endsWith('?')
    if (!actions.length) { remember(); displayClientChat(`Pip: ${reply}${awaitingReply ? ' (Reply in chat, or type /ai stop.)' : ''}`); return }
    // Only the local single-player server is allowed to receive bounded, validated block updates.
    const server = localServer as any
    const player = server.players?.[0]
    if (!miscUiState.singleplayer || miscUiState.wanOpened || server.players.length !== 1 || !player?.world || !bot?.entity) throw new Error('Open a private single-player world first.')
    const origin = bot.entity.position.floored()
    const blocks = new Map<string, { pos: Vec3, state: number }>()
    const spawns: Vec3[] = []
    for (const action of actions) {
      if (action.kind === 'villager') {
        if (Math.abs(action.from.x) < 3 && Math.abs(action.from.z) < 3) throw new Error('That villager would be too close to you. Try a different spot.')
        const pos = origin.offset(action.from.x, action.from.y, action.from.z)
        if (!bot.blockAt(pos) || !bot.blockAt(pos.offset(0, 1, 0))) throw new Error('That villager would be outside the loaded world.')
        spawns.push(pos)
        continue
      }
      const state = server.mcData.blocksByName[action.block]?.defaultState
      if (!Number.isInteger(state)) throw new Error(`This world does not support ${action.block}.`)
      for (let x = Math.min(action.from.x, action.to.x); x <= Math.max(action.from.x, action.to.x); x++) {
        for (let y = Math.min(action.from.y, action.to.y); y <= Math.max(action.from.y, action.to.y); y++) {
          for (let z = Math.min(action.from.z, action.to.z); z <= Math.max(action.from.z, action.to.z); z++) {
            if (Math.abs(x) < 3 && Math.abs(z) < 3) throw new Error('That build is too close to you. Move to an open spot and try again.')
            const pos = origin.offset(x, y, z)
            if (!bot.blockAt(pos)) throw new Error('Part of that build is outside the loaded world. Try closer to you.')
            blocks.set(`${pos.x},${pos.y},${pos.z}`, { pos, state })
          }
        }
      }
    }
    const { villager } = server.mcData.entitiesByName
    if (spawns.length && (!villager || typeof server.spawnMob !== 'function')) throw new Error('Villagers are not supported in this world yet.')
    for (const { pos } of blocks.values()) {
      if (await player.world.getBlockStateId(pos) !== 0) throw new Error('That spot is not empty. Find a clear area and try again; I did not change anything.')
    }
    for (const pos of spawns) {
      if (blocks.has(`${pos.x},${pos.y},${pos.z}`) || blocks.has(`${pos.x},${pos.y + 1},${pos.z}`) || await player.world.getBlockStateId(pos) !== 0 || await player.world.getBlockStateId(pos.offset(0, 1, 0)) !== 0) throw new Error('There is no safe room for a villager there. Try a clearer spot.')
    }
    if (stopped()) return
    if (localServer !== server || !miscUiState.singleplayer || miscUiState.wanOpened || server.players.length !== 1) throw new Error('The world changed while I was planning. Please try again.')
    placing = true
    building = true
    for (const { pos, state } of blocks.values()) await server.setBlock(player.world, pos, state)
    for (const pos of spawns) server.spawnMob(villager.id, player.world, pos)
    if (!stopped()) remember()
    displayClientChat(`Pip: ${String(plan.reply || 'Build complete!').slice(0, 500)} (${blocks.size} blocks, ${spawns.length} villagers)`)
  } catch (error) {
    if (stopped()) return
    displayClientChat(`Pip: ${error instanceof Error ? error.message.slice(0, 300) : 'Something went wrong. Please try again.'}`)
  } finally {
    clearTimeout(timeout)
    if (placing) building = false
    if (!stopped()) pending = undefined
  }
}

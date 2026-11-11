import { displayClientChat } from './botUtils'
import { miscUiState } from './globalState'
import { abramsDisplayBlueprint } from './militaryVehicles'

let busy = false

export async function runMilitaryCommand (args: string[]) {
  if (args.join(' ').trim().toLowerCase() !== 'abrams') {
    displayClientChat('Military models: /military abrams — place a stationary tank display in clear space.')
    return
  }
  if (busy) { displayClientChat('A military model is already being placed.'); return }
  if (!miscUiState.singleplayer || miscUiState.wanOpened || !localServer || !bot?.entity) {
    displayClientChat('Military models can only be placed in your private single-player world.')
    return
  }
  busy = true
  try {
    const server = localServer as any
    const player = server.players?.[0]
    if (server.players.length !== 1 || !player?.world) throw new Error('Open a private single-player world first.')
    const origin = bot.entity.position.floored().offset(4, 0, 3)
    const blocks = abramsDisplayBlueprint().map(block => {
      const state = server.mcData.blocksByName[block.block]?.defaultState
      if (!Number.isInteger(state)) throw new Error(`This world does not support ${block.block}.`)
      const pos = origin.offset(block.x, block.y, block.z)
      if (!bot.blockAt(pos)) throw new Error('The tank would be outside the loaded world. Try a more open spot.')
      return { pos, state }
    })
    for (const { pos } of blocks) if (await player.world.getBlockStateId(pos) !== 0) throw new Error('The tank needs clear, empty space. Nothing was changed; try a flat open area.')
    if (localServer !== server || !miscUiState.singleplayer || miscUiState.wanOpened || server.players.length !== 1) throw new Error('The world changed while placing the tank. Try again.')
    for (const { pos, state } of blocks) await server.setBlock(player.world, pos, state)
    displayClientChat('Placed an Abrams-inspired tank display nearby. This first model is stationary; driving is planned for a later version.')
  } catch (error) {
    displayClientChat(error instanceof Error ? error.message.slice(0, 300) : 'The tank could not be placed.')
  } finally { busy = false }
}

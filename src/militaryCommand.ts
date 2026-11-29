import type { Object3D } from 'three'
import { displayClientChat } from './botUtils'
import { miscUiState } from './globalState'
import { createTankModel } from './militaryTankModel'

type SceneOrigin = { addAndTrack: (object: Object3D) => void, removeAndUntrack: (object: Object3D) => void }
type WorldRenderer = { sceneOrigin: SceneOrigin }
const previews: Array<{ renderer: WorldRenderer, object: Object3D }> = []
let busy = false

function clearPreviews () {
  for (const { renderer, object } of previews.splice(0)) {
    renderer.sceneOrigin.removeAndUntrack(object)
    object.traverse(part => {
      const mesh = part as Object3D & { geometry?: { dispose: () => void }, material?: { dispose: () => void } | Array<{ dispose: () => void }> }
      mesh.geometry?.dispose()
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
      for (const material of materials) material.dispose()
    })
  }
}

export async function runMilitaryCommand (args: string[]) {
  const action = args.join(' ').trim().toLowerCase()
  if (action === 'clear') { clearPreviews(); displayClientChat('Removed this session’s tank previews.'); return }
  if (action !== 'abrams') {
    displayClientChat('Military models: /military abrams creates a custom 3D tank preview; /military clear removes previews.')
    return
  }
  if (busy) { displayClientChat('A military model is already being placed.'); return }
  if (!miscUiState.singleplayer || miscUiState.wanOpened || !localServer || !bot?.entity) {
    displayClientChat('Tank previews are available in a private single-player world.')
    return
  }
  if (previews.length >= 8) { displayClientChat('There are already eight tank previews. Use /military clear first.'); return }
  busy = true
  try {
    const server = localServer as any
    const player = server.players?.[0]
    const renderer = (globalThis as unknown as { world?: WorldRenderer }).world
    if (server.players.length !== 1 || !player?.world) throw new Error('Open a private single-player world first.')
    if (!renderer?.sceneOrigin) throw new Error('This renderer cannot show custom models yet. Use the standard Three.js renderer.')
    const origin = bot.entity.position.floored().offset(8, 0, 3)
    // Do not put a model inside terrain or outside the currently loaded area.
    for (let x = -5; x <= 3; x++) {
      for (let z = -2; z <= 2; z++) {
        for (let y = 0; y <= 3; y++) {
          const pos = origin.offset(x, y, z)
          if (!bot.blockAt(pos)) throw new Error('The tank needs a loaded, clear area nearby.')
          if (await player.world.getBlockStateId(pos) !== 0) throw new Error('The tank needs a larger clear, flat area. Nothing was changed.')
        }
      }
    }
    if (localServer !== server || !miscUiState.singleplayer || miscUiState.wanOpened || server.players.length !== 1) throw new Error('The world changed. Try again.')
    const tank = createTankModel()
    // The sheet tank's nose is -z. A quarter turn points that nose toward the player.
    tank.rotation.y = Math.PI / 2
    renderer.sceneOrigin.addAndTrack(tank)
    tank.position.set(origin.x, origin.y, origin.z)
    previews.push({ renderer, object: tank })
    // One listener per world, however many tanks are placed.
    bot.off('end', clearPreviews)
    bot.once('end', clearPreviews)
    displayClientChat('Placed a custom 3D tank preview nearby. It is stationary and lasts for this session; /military clear removes it.')
  } catch (error) {
    displayClientChat(error instanceof Error ? error.message.slice(0, 300) : 'The tank could not be placed.')
  } finally { busy = false }
}

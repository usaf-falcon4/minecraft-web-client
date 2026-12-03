import { LocalServer } from './customServer'
import { registerHostBlockCheck } from './ingame/hostRegistry'
import { registerOpenCraft } from './opencraft/register'
import { createWorldgenProvider } from './worldgen/datapack'
import './worldgen/gamedata'
import { fsState } from './loadSave'
import { withWorldgenWorkers } from './worldgen/workerOptions'

const { createMCServer } = require('flying-squid/dist')

export const startLocalServer = (serverOptions) => {
  registerOpenCraft()
  // Confirms any package cubes queued before this start are in the indexed block table.
  registerHostBlockCheck()
  const { worldFolder } = serverOptions
  // The browser file system silently drops writes to read-only mounts; copies under /data are written even then.
  const readOnly = fsState.isReadonly && !(worldFolder?.startsWith('/data') && !fsState.inMemorySave)
  const worldgenProvider = createWorldgenProvider({ worldFolder, readOnly })
  const options = withWorldgenWorkers(serverOptions)
  const { generation } = options
  const passOptions = {
    ...options,
    ...generation && { generation: { ...generation, options: { ...generation.options, worldgenProvider } } },
    Server: LocalServer
  }
  const server: NonNullable<typeof localServer> = createMCServer(passOptions)
  server.formatMessage = (message) => `[server] ${message}`
  server.options = passOptions
  //@ts-expect-error todo remove
  server.looseProtocolMode = true
  return server
}

// features that flying-squid doesn't support at all
// todo move & generate in flying-squid
// (`teleportUsesOwnPacket` was here too: flying-squid now waits for `teleport_confirm` and ignores every movement until it
// arrives, so without the confirm the server kept the player at the first /tp target and never sent the chunks around them)
export const unsupportedLocalServerFeatures = ['transactionPacketExists']

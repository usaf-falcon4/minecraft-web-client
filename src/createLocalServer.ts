import { LocalServer } from './customServer'
import { registerOpenCraft } from './opencraft/register'
import './worldgen/datapack'
import './worldgen/gamedata'
import { withWorldgenWorkers } from './worldgen/workerOptions'

const { createMCServer } = require('flying-squid/dist')

export const startLocalServer = (serverOptions) => {
  registerOpenCraft()
  const passOptions = { ...withWorldgenWorkers(serverOptions), Server: LocalServer }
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

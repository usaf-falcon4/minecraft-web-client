import { LocalServer } from './customServer'
import { registerOpenCraft } from './opencraft/register'

const { createMCServer } = require('flying-squid/dist')

export const startLocalServer = (serverOptions) => {
  registerOpenCraft()
  const passOptions = { ...serverOptions, Server: LocalServer }
  const server: NonNullable<typeof localServer> = createMCServer(passOptions)
  server.formatMessage = (message) => `[server] ${message}`
  server.options = passOptions
  //@ts-expect-error todo remove
  server.looseProtocolMode = true
  return server
}

// features that flying-squid doesn't support at all
// todo move & generate in flying-squid
export const unsupportedLocalServerFeatures = ['transactionPacketExists', 'teleportUsesOwnPacket']

import path from 'node:path'
import { createCommsServer } from './server'
import { Community } from './domain'
import { Store } from './store'

async function main () {
  const dataFile = path.resolve(process.env.COMMS_DATA_FILE ?? '.comms-data/state.json')
  if (process.argv.length > 2) {
    if (process.argv.length !== 4 || process.argv[2] !== '--remove-team') throw new Error('Usage: services/comms/index.ts [--remove-team <team-id>]')
    const store = await Store.open(dataFile)
    try { await new Community(store).removeTeam(process.argv[3]) } finally { await store.close() }
    console.log('Team removed; pending media cleanup will run on service startup')
    return
  }
  const host = process.env.COMMS_HOST ?? '127.0.0.1'
  const port = Number(process.env.COMMS_PORT ?? '8090')
  if (!Number.isInteger(port) || port < 0 || port > 65_535) throw new Error('Invalid COMMS_PORT')
  const allowedOrigins = (process.env.COMMS_ORIGINS ?? 'http://localhost:3000').split(',').map(s => s.trim())
  if (!['127.0.0.1', '::1', 'localhost'].includes(host) && !process.env.COMMS_ORIGINS) throw new Error('Remote hosting requires explicit COMMS_ORIGINS and a TLS reverse proxy')
  const mediaValues = [process.env.LIVEKIT_URL, process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET]
  if (mediaValues.some(Boolean) && !mediaValues.every(Boolean)) throw new Error('Set all three LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET values')
  const service = await createCommsServer({
    dataFile, allowedOrigins,
    trustProxy: Number(process.env.COMMS_TRUST_PROXY_HOPS ?? '0'),
    media: mediaValues.every(Boolean) ? { url: mediaValues[0]!, apiKey: mediaValues[1]!, apiSecret: mediaValues[2]! } : undefined
  })
  try {
    const address = await service.listen(port, host)
    console.log(`Communications backend listening at ${address}`)
  } catch (error) { await service.close(); throw error }
  const shutdown = () => { void service.close().then(() => process.exit(0), () => process.exit(1)) }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

void main().catch(error => { console.error(error.message); process.exitCode = 1 })

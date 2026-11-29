// One writer at a time for a world's level.dat.
// The server library writes it on its own (right after a new world starts, then every minute) while the app saves too. Two writes of
// a new file both try to create it, and browser storage refuses the second (EEXIST). The player save also reads level.dat, adds the
// player and writes it back, which replaced whatever was written in between with the older content.

const { builtinPlugins } = require('flying-squid/dist/lib/modules') as { builtinPlugins: Record<string, unknown> }

const levelDatQueuePlugin = {
  server (serv: any) {
    let last: Promise<unknown> = Promise.resolve()
    const queued = (method: 'writeLevelDat' | 'savePlayersSingleplayer') => {
      const write = serv[method]
      serv[method] = async () => {
        const result = last.then(async () => write())
        last = result.catch(() => {}) // a failed write is reported to its caller and does not stop later ones
        return result
      }
    }
    // The world module defines `writeLevelDat` before it sends the seed and schedules its first write after that, and defines the
    // player save by the time all plugins are ready.
    serv.once('seed', () => queued('writeLevelDat'))
    serv.once('pluginsReady', () => queued('savePlayersSingleplayer'))
  },
}

/** Call before a server is created. The server library keeps its plugins in a plain list. */
export const registerLevelDatQueue = () => {
  builtinPlugins.levelDatQueue ??= levelDatQueuePlugin
}

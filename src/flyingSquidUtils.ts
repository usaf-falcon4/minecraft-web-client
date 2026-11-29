import * as crypto from 'crypto'
import UUID from 'uuid-1345'
import { proxy, subscribe } from 'valtio'
import { setLoadingScreenStatus } from './appStatus'
import { activeModalStack } from './globalState'
import { fsState } from './loadSave'
import { showNotification } from './react/NotificationProvider'
import { showOptionsModal } from './react/SelectOption'
import { storePendingWrites } from './storageWrites'


// https://github.com/PrismarineJS/node-minecraft-protocol/blob/cf1f67117d586b5e6e21f0d9602da12e9fcf46b6/src/server/login.js#L170
function javaUUID (s: string) {
  const hash = crypto.createHash('md5')
  hash.update(s, 'utf8')
  const buffer = hash.digest()
  buffer[6] = (buffer[6] & 15) | 48
  buffer[8] = (buffer[8] & 63) | 128
  return buffer
}

export function nameToMcOfflineUUID (name) {
  return (new UUID(javaUUID('OfflinePlayer:' + name))).toString()
}

export async function savePlayers (autoSave: boolean) {
  if (!localServer?.players[0]) return
  if (autoSave && new URL(location.href).searchParams.get('noSave') === 'true') return
  //@ts-expect-error TODO
  await localServer.savePlayersSingleplayer()
}

let activeSave: Promise<void> | undefined
let queuedSave: Promise<void> | undefined

const writeServerToStorage = async (autoSave: boolean) => {
  const server = localServer
  if (!server) return
  console.time('save server')
  try {
    // every dimension and extra world, not only the overworld
    const { overworld, worlds = { overworld }, savePortals, saveAllPlayerDataToDisk } = server as any
    // A part that fails does not stop the others, and the failure is reported only once nothing is still writing.
    const failures: unknown[] = []
    const settle = async (...parts: Array<Promise<unknown>>) => {
      for (const result of await Promise.allSettled(parts)) {
        if (result.status === 'rejected') failures.push(result.reason)
      }
    }
    // level.dat goes first and alone. The player save reads level.dat back and rewrites it, so running
    // both at once failed on a new world (no file yet) and could leave either version on top.
    await settle((async () => server.writeLevelDat())())
    await settle(
      savePlayers(autoSave),
      ...Object.values<import('prismarine-world').world.World>(worlds).map(async world => world.saveNow()),
      (async () => savePortals?.())(),
      (async () => saveAllPlayerDataToDisk?.())()
    )
    // region files are open files: the save is complete once they are in storage. After a failure too, for what was written.
    await settle(storePendingWrites())
    if (failures.length) {
      for (const other of failures.slice(1)) console.warn('Another part of the world save failed too', other)
      throw failures[0]
    }
  } finally {
    console.timeEnd('save server')
  }
}

// todo flying squid should expose save function instead
export const saveServer = async (autoSave = true): Promise<void> => {
  if (!localServer || fsState.isReadonly) return
  if (!activeSave) {
    activeSave = writeServerToStorage(autoSave).finally(() => {
      activeSave = undefined
    })
    return activeSave
  }
  // A save is still writing (hiding a tab asks three times in a row). Run one more when it ends so the
  // newest state is stored too; every caller that arrives meanwhile shares that one.
  queuedSave ??= activeSave.catch(() => {}).then(async () => {
    queuedSave = undefined
    return saveServer(autoSave)
  })
  return queuedSave
}

/** For timers and events that cannot wait for the save or show an error. */
export const saveServerInBackground = () => {
  saveServer(true).catch(err => {
    console.warn('World save failed', err)
  })
}

/** `asking`: the save failed and the player has not yet decided whether to leave anyway. */
export const worldLeaveState = proxy({ step: null as null | 'saving' | 'asking' | 'leaving' })
/** True while the world is saved before leaving it, and while it is being left. */
export const isLeavingWorld = () => worldLeaveState.step === 'saving' || worldLeaveState.step === 'leaving'

const STAY = 'Stay in world'
const LEAVE_UNSAVED = 'Leave without saving'

/** True only when the player picks leaving. Staying is the first choice, so it is the one that has the focus. */
const askToLeaveUnsaved = async () => {
  const answer = showOptionsModal('The world could not be saved. Leaving now loses all progress that is not saved yet.', [STAY, LEAVE_UNSAVED], {
    cancel: false,
    descriptions: ['Keep playing and leave later. Nothing is thrown away.', 'Changes that are not saved yet are lost for good.']
  })
  // Escape (Back on a gamepad) closes the question without answering it
  let unsubscribe = () => {}
  const dismissed = new Promise<undefined>(resolve => {
    unsubscribe = subscribe(activeModalStack, () => {
      // resolved a task later: the question also closes after a choice, which must win
      if (!activeModalStack.some(modal => modal.reactType === 'general-select')) setTimeout(resolve)
    })
  })
  try {
    return await Promise.race([answer, dismissed]) === LEAVE_UNSAVED
  } finally {
    unsubscribe()
  }
}

const leaveWorld = async () => {
  if (localServer) {
    worldLeaveState.step = 'saving'
    // Saving takes many small steps. The game does not draw behind a loading screen, so the steps do not wait for frames
    // (about 10 s instead of well under 1 s on a device that renders slowly).
    setLoadingScreenStatus('Saving world')
    try {
      await saveServer()
    } catch (err) {
      console.error('Could not save the world before leaving it', err)
      worldLeaveState.step = 'asking'
      setLoadingScreenStatus(undefined)
      showNotification('Could not save the world', String(err?.message ?? err), true)
      if (!await askToLeaveUnsaved()) {
        worldLeaveState.step = null
        return false
      }
      setLoadingScreenStatus('Leaving world')
    }
    worldLeaveState.step = 'leaving'
    void localServer.quit() // todo investigate we should await
  }
  window.history.replaceState({}, '', `${window.location.pathname}`) // remove qs
  bot.end('You left the server')
  location.reload()
  return true
}

let activeLeave: Promise<boolean> | undefined

/**
 * Leaves the world, saving a single-player one first. When that save fails the player chooses between staying and leaving without
 * saving. Resolves to false when the player stays.
 */
export const disconnect = async () => {
  // asked again while saving or asking: the attempt under way answers
  activeLeave ??= leaveWorld().finally(() => {
    activeLeave = undefined
  })
  return activeLeave
}

import { saveServerInBackground } from './flyingSquidUtils'
import { watchUnloadForCleanup } from './gameUnload'
import { showModal } from './globalState'
import { options } from './optionsStorage'
import { chatInputValueGlobal } from './react/Chat'
import { showNotification } from './react/NotificationProvider'

/** Save rhythm when the singleplayerAutoSave option is on. */
const AUTO_SAVE_MS = 2000
/** Save rhythm for everyone else. */
const BACKGROUND_SAVE_MS = 30_000

export default () => {
  localServer!.on('warpsLoaded', () => {
    if (!localServer) return
    showNotification(`${localServer.warps.length} Warps loaded`, 'Use /warp <name> to teleport to a warp point.', false, 'label-alt', () => {
      chatInputValueGlobal.value = '/warp '
      showModal({ reactType: 'chat' })
    })
  })

  // Changed chunks reach storage about a second after they change. The world's level.dat was only written
  // when the tab was hidden or closed, or after a minute, so a tab that died first (phones do this when
  // memory runs out) left a brand-new world listed as broken. Write it as soon as the world starts, then
  // keep a calm background save going. A save takes about 20 ms.
  saveServerInBackground()
  let lastSave = Date.now()
  const autoSaveInterval = setInterval(() => {
    const wait = options.singleplayerAutoSave ? AUTO_SAVE_MS : BACKGROUND_SAVE_MS
    if (Date.now() - lastSave < wait) return
    lastSave = Date.now()
    saveServerInBackground()
  }, AUTO_SAVE_MS)
  watchUnloadForCleanup(() => {
    clearInterval(autoSaveInterval)
  })
}

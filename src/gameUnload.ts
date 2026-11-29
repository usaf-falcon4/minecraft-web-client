import { subscribe } from 'valtio'
import { miscUiState } from './globalState'

let toCleanup = [] as Array<() => void>

/** Runs `func` once, when the session it was registered in ends. */
export const watchUnloadForCleanup = (func: () => void) => {
  toCleanup.push(func)
}

// A session ends when the loaded game is unloaded, or when it ends without having loaded (a failed or refused connection), which
// is when `disconnectedCleanup` is recorded. The state also changes while a world is loading, before the game counts as loaded.
subscribe(miscUiState, ops => {
  // the changes themselves, not the state now: several are told at once, and the record of an ended session can outlive it
  const ended = (ops as unknown as Array<[string, string[], unknown, unknown]>).some(([, path, value, previous]) => {
    if (path.length !== 1) return false
    if (path[0] === 'gameLoaded') return previous === true && value === false
    return path[0] === 'disconnectedCleanup' && Boolean(value)
  })
  if (!ended) return
  const funcs = toCleanup
  toCleanup = []
  for (const func of funcs) func()
})

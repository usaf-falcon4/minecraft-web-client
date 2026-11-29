/**
 * The part of IndexedDB BrowserFS uses, in memory, for tests: saved worlds live on its async key-value file system. Transactions
 * behave as in a browser where that matters here: what one writes appears all at once when it completes, nobody else sees it before,
 * and it completes (or is aborted) only after its last request. (A browser lets readers run side by side; running every transaction
 * after the one before it is an order it may also choose.)
 */
export const memoryIndexedDB = ({ isFull = () => false, onPut }: {
  /** while true there is no room: a transaction that wrote something is aborted after all its requests succeeded */
  isFull?: () => boolean
  /** runs right after storage took a copy of what is being stored */
  onPut?: (copy: ArrayBuffer) => void
} = {}) => {
  const data = new Map<string, ArrayBuffer>()
  const waiting: Array<() => void> = []

  const transaction = () => {
    const requests: Array<{ request: any, run: () => unknown }> = []
    const changes = new Map<string, ArrayBuffer | undefined>()
    let aborted = false
    const ask = (run: () => unknown) => {
      const request: any = {}
      requests.push({ request, run })
      return request
    }
    const get = (key: string) => (changes.has(key) ? changes.get(key) : data.get(key))
    const put = (value: ArrayBuffer, key: string) => {
      const copy = structuredClone(value) // IndexedDB copies what it stores
      changes.set(key, copy)
      onPut?.(copy)
    }
    const store = {
      get: (key: string) => ask(() => get(key)),
      put: (value: ArrayBuffer, key: string) => ask(() => put(value, key)),
      add: (value: ArrayBuffer, key: string) => ask(() => {
        if (get(key)) throw new Error('key exists')
        put(value, key)
      }),
      delete: (key: string) => ask(() => { changes.set(key, undefined) }),
    }
    const tx: any = {
      objectStore: () => store,
      abort () { aborted = true }
    }
    // one request at a time; a success handler may ask for more, and the transaction ends when none is left
    const step = () => {
      const next = aborted ? undefined : requests.shift()
      if (next) {
        let result: unknown
        let failed = false
        try {
          result = next.run()
        } catch {
          failed = true
        }
        if (failed) next.request.onerror({ preventDefault () {} })
        else next.request.onsuccess({ target: { result } })
        setTimeout(step)
        return
      }
      if (!aborted && changes.size && isFull()) {
        tx.error = new DOMException('no room', 'QuotaExceededError')
        aborted = true
      }
      if (aborted) {
        tx.onabort?.()
      } else {
        for (const [key, value] of changes) {
          if (value) data.set(key, value)
          else data.delete(key)
        }
        tx.oncomplete?.()
      }
      waiting.shift()
      if (waiting.length) setTimeout(waiting[0]!)
    }
    waiting.push(step)
    if (waiting.length === 1) setTimeout(step)
    return tx
  }

  const db = {
    objectStoreNames: { contains: () => true },
    transaction,
  }
  return {
    open () {
      const request: any = {}
      setTimeout(() => request.onsuccess({ target: { result: db } }))
      return request
    }
  }
}

import loadWorld from 'prismarine-world'
import { describe, expect, test, vi } from 'vitest'

// patches/prismarine-world: the library emptied its whole save queue after each save, so a change made while the chunk was being
// written was never saved, and one failed write made every later save fail and stopped saving on a timer

const World = loadWorld('1.18.2') as any

/** Storage that records what each write got, and holds writes until released when asked to. */
const recordingStorage = () => {
  const written: number[] = []
  const waiting: Array<() => void> = []
  const storage = {
    written,
    hold: false,
    fail: false,
    release () {
      for (const done of waiting.splice(0)) done()
    },
    async load () {
      return null
    },
    async save (x: number, z: number, chunk: { version: number }) {
      if (storage.fail) throw new Error('storage is full')
      written.push(chunk.version) // chunks are serialized when the write starts
      if (storage.hold) await new Promise<void>(resolve => { waiting.push(resolve) })
    }
  }
  return storage
}

const edit = (world: any, chunk: { version: number }) => {
  chunk.version++
  world.queueSaving(0, 0)
}

describe('saving changed chunks', () => {
  test('a change made while the chunk is being written is saved next time', async () => {
    const storage = recordingStorage()
    const world = new World(null, storage, 0)
    const chunk = { version: 1 }
    world.setLoadedColumn(0, 0, chunk)

    storage.hold = true
    const first = world.saveNow()
    edit(world, chunk)
    storage.hold = false
    storage.release()
    await first
    await world.saveNow()

    expect(storage.written).toEqual([1, 2])
    expect(world.savingQueue.size).toBe(0)
  })

  test('a chunk changed during its write stays loaded until the change is saved', async () => {
    const storage = recordingStorage()
    const world = new World(null, storage, 0)
    const chunk = { version: 1 }
    world.setLoadedColumn(0, 0, chunk)

    storage.hold = true
    const first = world.saveNow()
    edit(world, chunk)
    world.unloadColumn(0, 0)
    storage.hold = false
    storage.release()
    await first

    expect(world.getLoadedColumn(0, 0)).toBe(chunk)
    await world.saveNow()
    expect(storage.written).toEqual([1, 2])
    expect(world.getLoadedColumn(0, 0)).toBeUndefined()
  })

  test('a failed write is reported, kept and written once storage works again', async () => {
    const storage = recordingStorage()
    const world = new World(null, storage, 0)
    world.setLoadedColumn(0, 0, { version: 1 })

    storage.fail = true
    await expect(world.saveNow()).rejects.toThrow('storage is full')
    storage.fail = false
    await world.saveNow()

    expect(storage.written).toEqual([1])
    expect(world.savingQueue.size).toBe(0)
  })

  test('saving on a timer carries on after a failed write', async () => {
    vi.useFakeTimers()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const storage = recordingStorage()
      const world = new World(null, storage, 10)
      storage.fail = true
      world.setLoadedColumn(0, 0, { version: 1 })
      await vi.advanceTimersByTimeAsync(25)
      storage.fail = false
      await vi.advanceTimersByTimeAsync(25)
      world.stopSaving()

      expect(storage.written).toEqual([1])
    } finally {
      warn.mockRestore()
      vi.useRealTimers()
    }
  })

  test('waiting for saving returns once everything queued is written, with the timer stopped', async () => {
    const storage = recordingStorage()
    const world = new World(null, storage, 0)
    const chunk = { version: 1 }
    world.setLoadedColumn(0, 0, chunk)

    storage.hold = true
    const waited = world.waitSaving()
    edit(world, chunk)
    storage.hold = false
    storage.release()
    await waited

    expect(storage.written).toEqual([1, 2])
  })
})

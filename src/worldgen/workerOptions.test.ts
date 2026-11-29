// A saved world takes its generator from level.dat, which the server reads after startup: opening a noise world from the
// world list asks for the default generator. So every generation has to carry the worker factory, or such a world
// generates its chunks on the UI thread.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withWorldgenWorkers } from './workerOptions'
import { createWorldgenWorker } from './workerFactory'

describe('withWorldgenWorkers', () => {
  beforeEach(() => {
    vi.stubGlobal('Worker', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('gives the default opencraft generation the worker factory', () => {
    const { generation } = withWorldgenWorkers({ generation: { name: 'opencraft', options: {} } })
    expect(generation.name).toBe('opencraft')
    expect(generation.options.workerFactory).toBe(createWorldgenWorker)
  })

  it('keeps workers: 0 (generate in-process)', () => {
    const { generation } = withWorldgenWorkers({ generation: { name: 'noise', options: { workers: 0, seed: '1' } } })
    expect(generation.options).toMatchObject({ workers: 0, seed: '1' })
  })

  it('keeps a supplied worker factory', () => {
    const workerFactory = () => ({})
    const { generation } = withWorldgenWorkers({ generation: { name: 'noise', options: { workerFactory } } })
    expect(generation.options.workerFactory).toBe(workerFactory)
  })

  it('leaves the options of single file builds unchanged', () => {
    vi.stubEnv('SINGLE_FILE_BUILD', 'true')
    const serverOptions = { generation: { name: 'opencraft', options: {} } }
    const result = withWorldgenWorkers(serverOptions)
    expect(result).toBe(serverOptions)
    expect(result.generation.options).toEqual({})
  })
})

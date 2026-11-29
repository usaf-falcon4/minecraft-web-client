import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const chat = vi.hoisted(() => vi.fn())
vi.mock('./botUtils', () => ({ displayClientChat: chat }))
vi.mock('./globalState', () => ({ miscUiState: { singleplayer: true, wanOpened: false } }))

const answer = (reply: string) => new Response(JSON.stringify({ reply, actions: [] }))
const said = () => chat.mock.calls.map(([text]) => text as string)

function pendingFetch () {
  let resolve!: (response: Response) => void
  const promise = new Promise<Response>(done => { resolve = done })
  return { promise, resolve }
}

describe('Pip chat assistant', () => {
  const fetchMock = vi.fn()
  let pip: typeof import('./opencraftAssistant')

  beforeEach(async () => {
    vi.resetModules()
    chat.mockReset()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('bot', { entity: {} })
    vi.stubGlobal('localServer', {})
    pip = await import('./opencraftAssistant')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('says it is unavailable when no AI service answers, instead of showing a parse error', async () => {
    fetchMock.mockResolvedValue(new Response('<!DOCTYPE html><pre>Cannot POST</pre>', { status: 404 }))

    await pip.runBuildingAssistant(['build', 'a', 'house'])

    expect(said().at(-1)).toBe('Pip: Pip is not available: the AI service did not answer.')
  })

  it('says it took too long even when the answer had started arriving', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(async (_url, { signal }: { signal: AbortSignal }) => ({
      ok: true,
      json: async () => new Promise((_resolve, reject) => { signal.addEventListener('abort', () => reject(signal.reason)) }),
    }))
    const running = pip.runBuildingAssistant(['build', 'a', 'house'])

    await vi.advanceTimersByTimeAsync(55_000)
    await running

    expect(said().at(-1)).toBe('Pip: Pip took too long to answer. Please try again.')
  })

  it('leaves ordinary chat alone while it is working on a follow-up answer', async () => {
    const second = pendingFetch()
    fetchMock.mockResolvedValueOnce(answer('What colour?')).mockReturnValueOnce(second.promise)
    await pip.runBuildingAssistant(['build', 'a', 'house'])

    expect(pip.handlePipReply('red')).toBe(true)
    expect(pip.handlePipReply('hello everyone')).toBe(false)

    second.resolve(answer('Done.'))
    await vi.waitFor(() => expect(said().at(-1)).toBe('Pip: Done.'))
  })

  it('can be asked again straight after being stopped', async () => {
    fetchMock.mockReturnValueOnce(pendingFetch().promise).mockResolvedValueOnce(answer('Sure.'))
    void pip.runBuildingAssistant(['build', 'a', 'house'])

    await pip.runBuildingAssistant(['stop'])
    await pip.runBuildingAssistant(['build', 'a', 'tower'])

    expect(said().at(-1)).toBe('Pip: Sure.')
    expect(fetchMock.mock.calls[0]![1].signal.aborted).toBe(true)
  })

  it('drops the pending answer when stopped while thinking', async () => {
    const request = pendingFetch()
    fetchMock.mockReturnValueOnce(request.promise)
    const running = pip.runBuildingAssistant(['build', 'a', 'house'])

    await pip.runBuildingAssistant(['stop'])
    request.resolve(answer('Where should it go?'))
    await running

    expect(said().at(-1)).toBe('Pip: Chat closed. Use /ai whenever you need me.')
    expect(pip.handlePipReply('here')).toBe(false)
  })
})

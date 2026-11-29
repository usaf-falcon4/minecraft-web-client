import { describe, expect, test } from 'vitest'
import { createContentRegistry } from './contentRegistry'

describe('content-registry', () => {
  test('keeps same-named content distinct, resolves aliases, and never substitutes unknown IDs', () => {
    const registry = createContentRegistry()
    registry.register('test:mod-a', ['test:copper-a'], { 'test:copper': 'test:copper-a' })
    registry.register('test:mod-b', ['test:copper-b'], {})

    const resolved = registry.resolve('test:copper')
    const unknown = registry.resolve('missing:ore')

    expect(resolved.id).toBe('test:copper-a')
    expect(resolved.known).toBe(true)
    expect(unknown).toEqual({ id: 'missing:ore', known: false })
  })

  test('rejects a conflicting alias without mutating the registry', () => {
    const registry = createContentRegistry()
    registry.register('test:mod-a', ['test:copper-a'], { 'test:copper': 'test:copper-a' })

    expect(() => registry.register('test:mod-b', ['test:copper-b'], { 'test:copper': 'test:copper-b' }))
      .toThrow('alias-conflict')
    expect(registry.list()).toEqual(['test:copper-a'])
  })

  test('releasing one owner is idempotent and removes only that owner’s entries', async () => {
    const registry = createContentRegistry()
    const handleA = registry.register('test:mod-a', ['test:copper-a'], { 'test:copper': 'test:copper-a' })
    registry.register('test:mod-b', ['test:copper-b'], {})

    await handleA.release()
    await handleA.release()

    const remainingIds = registry.list()
    expect(remainingIds).toContain('test:copper-b')
    expect(remainingIds).not.toContain('test:copper-a')
    expect(registry.resolve('test:copper')).toEqual({ id: 'test:copper', known: false })
  })

  test('rejects duplicate IDs owned by another module', () => {
    const registry = createContentRegistry()
    registry.register('test:mod-a', ['test:copper-a'], {})

    expect(() => registry.register('test:mod-b', ['test:copper-a'], {})).toThrow('id-conflict')
  })
})

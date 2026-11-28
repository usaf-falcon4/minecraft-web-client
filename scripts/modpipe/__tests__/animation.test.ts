import { describe, expect, it } from 'vitest'
import { classifySidecar, entryStartTicks, frameAtTick, frameLayout, frameRect, planAnimation } from '../animation'
import { canonicalId, classifyResourcePath, rebaseResourcePath } from '../ids'
import { mqoPositions, parseMqo } from '../mqo'
import { canonicalIdSchema } from '../schema'

describe('frame layout follows the game that reads the file', () => {
  it('modern: a 64x32 sheet with no width/height is two frames side by side', () => {
    const laid = frameLayout(64, 32, {}, 'modern-1.13+')
    expect(laid).toEqual({ ok: true, layout: { frameWidth: 32, frameHeight: 32, columns: 2, rows: 1, sheetFrames: 2 } })
  })

  it('modern: width/height set the frame size and frames fill row by row', () => {
    const planned = planAnimation(32, 32, { width: 16, height: 16, frames: [3, 2, 1, 0] }, 'modern-1.13+')
    expect(planned.ok && planned.plan.layout.sheetFrames).toBe(4)
    expect(frameRect((planned as { ok: true, plan: { layout: Parameters<typeof frameRect>[0] } }).plan.layout, 3)).toEqual({ x: 16, y: 16, width: 16, height: 16 })
  })

  it('modern: a plain vertical strip still works', () => {
    expect(planAnimation(16, 64, { frametime: 3 }, 'modern-1.13+')).toMatchObject({ ok: true, plan: { totalTicks: 12 } })
  })

  it('legacy: frames are width-sized squares stacked vertically and width/height are not read', () => {
    expect(frameLayout(16, 48, { width: 8, height: 8 }, 'legacy-1.7')).toMatchObject({ ok: true, layout: { frameWidth: 16, frameHeight: 16, sheetFrames: 3 } })
    expect(frameLayout(64, 32, {}, 'legacy-1.7').ok).toBe(false)
  })

  it('rejects sheets that are not a whole number of frames and bad timing', () => {
    expect(frameLayout(48, 32, { width: 32 }, 'modern-1.13+').ok).toBe(false)
    const bad = planAnimation(16, 32, { frametime: 0, frames: [0, 7, { index: 1, time: -2 }] }, 'modern-1.13+')
    expect(bad.ok).toBe(false)
    expect(!bad.ok && bad.errors.join('|')).toMatch(/frametime.*frame index 7.*frame time -2/)
  })
})

describe('frame at tick is a pure, looping function', () => {
  const plan = (animation: object, h = 48) => {
    const result = planAnimation(16, h, animation, 'modern-1.13+')
    if (!result.ok) throw new Error(result.errors.join(', '))
    return result.plan
  }

  it('honours per-frame times and loops with no seam', () => {
    const p = plan({ frames: [{ index: 0, time: 2 }, 1, { index: 2, time: 3 }], frametime: 1 })
    expect(p.totalTicks).toBe(6)
    expect(entryStartTicks(p)).toEqual([0, 2, 3])
    expect([0, 1, 2, 3, 4, 5].map(t => frameAtTick(p, t).index)).toEqual([0, 0, 1, 2, 2, 2])
    expect(frameAtTick(p, p.totalTicks)).toEqual(frameAtTick(p, 0))
    expect(frameAtTick(p, -1).index).toBe(2)
  })

  it('interpolates towards the next sequence entry, wrapping at the end', () => {
    const p = plan({ frametime: 4, interpolate: true })
    expect(frameAtTick(p, 2).blend).toEqual({ next: 1, amount: 0.5 })
    expect(frameAtTick(p, 10).blend).toEqual({ next: 0, amount: 0.5 })
  })
})

describe('sidecar classification', () => {
  it('separates animations from behaviour sidecars and flags unknown keys', () => {
    expect(classifySidecar({ animation: {} })).toMatchObject({ kind: 'animation', hasAnimation: true, behaviorKinds: [] })
    expect(classifySidecar({ fusion: { type: 'connecting' } })).toMatchObject({ kind: 'fusion', hasAnimation: false, behaviorKinds: ['fusion'] })
    expect(classifySidecar({ texture: { blur: true } })).toMatchObject({ kind: 'texture-flags', behaviorKinds: [] })
    expect(classifySidecar({ mystery: 1 })).toMatchObject({ unknownKeys: ['mystery'] })
    expect(classifySidecar([])).toBeUndefined()
  })
})

describe('path classification', () => {
  it('classifies every sidecar as texture-mcmeta, not animation', () => {
    expect(classifyResourcePath('assets/rechiseled/textures/block/x.png.mcmeta')?.role).toBe('texture-mcmeta')
  })

  it('rebases loose mod folders without a layer so MCHeli content classifies', () => {
    expect(rebaseResourcePath('mods/mcheli/assets/mcheli/helicopters/ah-1z.txt')).toEqual({ inner: 'assets/mcheli/helicopters/ah-1z.txt', layer: undefined })
    const info = classifyResourcePath('mods/mcheli/assets/mcheli/helicopters/ah-1z.txt')
    expect(info).toMatchObject({ role: 'definition', namespace: 'mcheli' })
    expect(info?.layer).toBeUndefined()
    expect(canonicalId('voltz', info!)).toBe('voltz:mcheli/definition/helicopters/ah-1z')
    expect(classifyResourcePath('mods/mcheli/assets/mcheli/models/blocks/drafting_table.mqo')?.role).toBe('model-mqo')
    expect(classifyResourcePath('mods/mcheli/assets/mcheli/textures/blocks/drafting_table.png')?.role).toBe('texture')
    expect(classifyResourcePath('assets/othermod/helicopters/x.txt')).toBeUndefined()
  })

  it('gives embedded resource packs their own layer so ids never collide with base content', () => {
    const base = classifyResourcePath('assets/railways/textures/block/track.png')!
    const layered = classifyResourcePath('resourcepacks/legacy_palettes/assets/railways/textures/block/track.png')!
    expect(layered.layer).toBe('resourcepacks/legacy_palettes')
    expect(canonicalId('create-guns-boats', layered)).not.toBe(canonicalId('create-guns-boats', base))
    expect(canonicalIdSchema.safeParse(canonicalId('create-guns-boats', layered)).success).toBe(true)
  })

  it('classifies the animation-relevant formats that used to be invisible', () => {
    const role = (p: string) => classifyResourcePath(p)?.role
    expect(role('assets/alexsmobs/particles/bear_freddy.json')).toBe('particle')
    expect(role('assets/alloyed/ponder/bronze_bell/decoration.nbt')).toBe('ponder')
    expect(role('assets/geckolib3/animations/bat.animation.json')).toBe('animation')
    expect(role('assets/geckolib3/geo/bat.geo.json')).toBe('geo-model')
    expect(role('assets/icbmclassic/models/missile_conventional.tcn')).toBe('model-tcn')
    expect(role('assets/cgm/models/item/assault_rifle.cgmmeta')).toBe('model-meta')
    expect(role('assets/minecraft/shaders/core/crystal.fsh')).toBe('shader')
    expect(role('assets/minefactoryreloaded/language/it_IT.lang')).toBe('lang')
  })

  it('keeps legacy gui/render/armor textures apart from textures/ files', () => {
    const gui = classifyResourcePath('assets/mekanism/gui/elements/GuiAmplifierTab.png')!
    const tex = classifyResourcePath('assets/mekanism/textures/gui/elements/GuiAmplifierTab.png')!
    expect(gui.role).toBe('texture')
    expect(canonicalId('voltz', gui)).not.toBe(canonicalId('voltz', tex))
  })
})

describe('mqo parts', () => {
  const doc = [
    'Metasequoia Document', 'Format Text Ver 1.1', 'Object "body" {', '\tvisible 15', '\tvertex 4 {', '\t\t0 0 0', '\t\t1 0 0', '\t\t1 1 0', '\t\t0 1 0', '\t}', '\tface 2 {', '\t\t4 V(0 1 2 3) M(0)', '\t\t2 V(0 1)', '\t}', '}',
    'Object "rotor_main" {', '\tvisible 0', '\tvertex 3 {', '\t\t0 0 0', '\t\t2 0 0', '\t\t0 2 0', '\t}', '\tface 1 {', '\t\t3 V(0 1 2)', '\t}', '}', 'Eof',
  ].join('\r\n')

  it('lists named parts with geometry and drops lines', () => {
    const model = parseMqo(doc)
    expect(model.objects.map(o => [o.name, o.visible, o.vertices.length, o.faces.length])).toEqual([['body', 15, 4, 1], ['rotor_main', 0, 3, 1]])
    expect(mqoPositions(model.objects[0]!)).toHaveLength(2 * 3 * 3)
  })
})

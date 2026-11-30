#!/usr/bin/env node
/**
 * Map GeckoLib geo + animation JSON into a list of bbmodel_edit operations for the headless Blockbench MCP.
 * Does not write assets; prints an operations plan agents can feed to bbmodel_edit.
 *
 * Usage: node scripts/geckolib-capture/geo2bbmodel.mjs --geo <file> [--anim <file>] [--out <json>]
 */
import fs from 'node:fs'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    geo: { type: 'string' },
    anim: { type: 'string' },
    out: { type: 'string' },
  },
})

if (!values.geo) {
  console.error('Usage: node geo2bbmodel.mjs --geo <geo.json> [--anim <animation.json>] [--out plan.json]')
  process.exit(3)
}

const geo = JSON.parse(fs.readFileSync(values.geo, 'utf8'))
const anim = values.anim ? JSON.parse(fs.readFileSync(values.anim, 'utf8')) : null

const geometries = geo['minecraft:geometry'] ?? Object.entries(geo)
  .filter(([k]) => k.startsWith('geometry.'))
  .map(([identifier, value]) => ({ description: { identifier }, ...value }))

const operations = []
operations.push({ op: 'set_model_properties', props: { name: values.geo.split(/[/\\]/).pop() } })

for (const g of geometries) {
  const bones = g.bones ?? []
  for (const bone of bones) {
    operations.push({
      op: 'add_group',
      name: bone.name,
      origin: bone.pivot ?? [0, 0, 0],
      rotation: bone.rotation ?? [0, 0, 0],
      parent: bone.parent ?? null,
    })
    for (const cube of bone.cubes ?? []) {
      operations.push({
        op: 'add_cube',
        parent: bone.name,
        from: cube.origin ?? cube.from,
        size: cube.size,
        uv: cube.uv,
        inflate: cube.inflate ?? 0,
        mirror: cube.mirror ?? false,
      })
    }
  }
}

if (anim?.animations) {
  for (const [name, clip] of Object.entries(anim.animations)) {
    operations.push({ op: 'add_animation', name, length: clip.animation_length ?? 1, loop: clip.loop ?? 'once' })
    for (const [bone, channels] of Object.entries(clip.bones ?? {})) {
      for (const channel of ['rotation', 'position', 'scale']) {
        const value = channels[channel]
        if (!value) continue
        if (Array.isArray(value)) {
          operations.push({ op: 'set_keyframe', animation: name, bone, channel, time: 0, data_points: [{ x: value[0], y: value[1], z: value[2] }] })
        } else if (typeof value === 'object') {
          for (const [time, frame] of Object.entries(value)) {
            if (Number.isNaN(Number(time))) continue
            const vector = frame.vector ?? frame
            operations.push({
              op: 'set_keyframe',
              animation: name,
              bone,
              channel,
              time: Number(time),
              data_points: [{ x: vector[0], y: vector[1], z: vector[2] }],
              easing: frame.easing,
            })
          }
        }
      }
    }
  }
}

const plan = {
  schema: 'geo2bbmodel-v1',
  sourceGeo: values.geo,
  sourceAnim: values.anim ?? null,
  operations,
  note: 'Feed operations to bbmodel_edit in order. No Bedrock/GeckoLib importer exists in bbmodel; this bridge fills that gap.',
}

if (values.out) fs.writeFileSync(values.out, JSON.stringify(plan, null, 2) + '\n')
else console.log(JSON.stringify(plan, null, 2))

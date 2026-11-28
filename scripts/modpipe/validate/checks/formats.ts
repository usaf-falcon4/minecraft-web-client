import zlib from 'zlib'
import JSZip from 'jszip'
import { classifyResourcePath } from '../../ids'
import { parseMqo } from '../../mqo'
import { parseLooseJson } from '../../util'
import type { AssetRole } from '../../schema'
import type { CheckModule, RawFailure } from '../types'

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Roles this check covers; each has a cheap structural test that catches truncated or mislabelled files. */
const FORMAT_ROLES: ReadonlySet<AssetRole> = new Set<AssetRole>(['particle', 'animation', 'geo-model', 'model-meta', 'definition', 'model-mqo', 'model-tcn', 'ponder', 'shader'])

type Problem = string | undefined

const jsonObject = (text: string): { value?: Record<string, unknown>, problem?: string } => {
  const parsed = parseLooseJson(text)
  return isObject(parsed) ? { value: parsed } : { problem: 'is not a JSON object' }
}

const checkGeckoAnimation = (text: string): Problem => {
  const { value, problem } = jsonObject(text)
  if (!value) return problem
  return isObject(value.animations) && Object.keys(value.animations).length > 0 ? undefined : 'has no "animations" entries'
}

const checkGeo = (text: string): Problem => {
  const { value, problem } = jsonObject(text)
  if (!value) return problem
  const modern = Array.isArray(value['minecraft:geometry']) && value['minecraft:geometry'].length > 0
  return modern || Object.keys(value).some(key => key.startsWith('geometry.')) ? undefined : 'has no geometry (expected "minecraft:geometry" or "geometry.*")'
}

/** MCHeli definitions are `Key = value` lines with `;` or `//` comments; HUD files add bare `Else`/`EndIf`/`Exit` control lines, and kv-2.txt has dashed separators. */
const checkDefinition = (text: string): Problem => {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith(';') && !line.startsWith('//'))
  if (lines.length === 0) return 'has no definition lines'
  const bad = lines.find(line => !line.includes('=') && !/^(else|endif|exit|-{3,})$/i.test(line))
  return bad ? `line without "=": ${bad.slice(0, 60)}` : undefined
}

const checkMqo = (text: string): Problem => {
  if (!text.startsWith('Metasequoia Document')) return 'does not start with "Metasequoia Document"'
  const { objects } = parseMqo(text)
  if (objects.length === 0) return 'has no objects'
  for (const object of objects) {
    if (object.vertices.length === 0) continue
    if (object.vertices.some(v => v.some(n => !Number.isFinite(n)))) return `object "${object.name}" has a non-numeric vertex`
    if (object.faces.some(face => face.some(index => !Number.isInteger(index) || index < 0 || index >= object.vertices.length))) return `object "${object.name}" has a face index outside its ${object.vertices.length} vertices`
  }
  return undefined
}

const checkPonder = (bytes: Buffer): Problem => {
  if (bytes[0] !== 0x1F || bytes[1] !== 0x8B) return 'is not gzip (expected a gzipped NBT schematic)'
  try {
    return zlib.gunzipSync(bytes)[0] === 0x0A ? undefined : 'gunzipped data does not start with an NBT compound tag'
  } catch (error) {
    return `gzip is corrupt: ${error.message}`
  }
}

const checkTcn = async (bytes: Buffer): Promise<Problem> => {
  try {
    const zip = await JSZip.loadAsync(bytes)
    return zip.file('model.xml') ? undefined : 'Techne archive has no model.xml'
  } catch (error) {
    return `not a zip archive: ${error.message}`
  }
}

const checkShader = (sourcePath: string, text: string): Problem => {
  if (sourcePath.toLowerCase().endsWith('.json')) return jsonObject(text).problem
  return text.trim() ? undefined : 'is empty'
}

export const formats: CheckModule = {
  id: 'format-wellformed',
  since: '2026-11-28T23:00:00.000Z',
  tier: 'exact',
  dimension: 'metadata',
  description: 'Particles, GeckoLib animations and geometry, .cgmmeta, MCHeli definitions, MQO and Techne models, Ponder schematics and shaders are structurally valid for their format.',
  async run (ctx) {
    const failures: RawFailure[] = []
    let denominator = 0
    for (const [sourcePath, bytes] of ctx.extracted) {
      const role = classifyResourcePath(sourcePath)?.role
      if (!role || !FORMAT_ROLES.has(role)) continue
      denominator++
      const text = bytes.toString('utf8')
      let problem: Problem
      switch (role) {
        case 'particle':
        case 'model-meta': { problem = jsonObject(text).problem; break }
        case 'animation': { problem = checkGeckoAnimation(text); break }
        case 'geo-model': { problem = checkGeo(text); break }
        case 'definition': { problem = checkDefinition(text); break }
        case 'model-mqo': { problem = checkMqo(text); break }
        case 'ponder': { problem = checkPonder(bytes); break }
        case 'model-tcn': { problem = await checkTcn(bytes); break }
        default: { problem = checkShader(sourcePath, text) }
      }
      if (problem) failures.push({ subject: sourcePath, message: `${role} ${problem}` })
    }
    return { denominator, failures }
  },
}

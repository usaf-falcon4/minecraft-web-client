import { z } from 'zod'

type JsonSchema = Record<string, unknown>

// zod-to-json-schema is not installed (registry unreachable during vetting); this covers only the zod types used by modpipe schemas and throws on anything else.
export const toJsonSchema = (schema: z.ZodTypeAny): JsonSchema => {
  const withDescription = (out: JsonSchema) => (schema.description ? { ...out, description: schema.description } : out)
  const def = schema._def

  if (schema instanceof z.ZodString) {
    const out: JsonSchema = { type: 'string' }
    for (const check of def.checks) {
      if (check.kind === 'regex') out.pattern = check.regex.source
      if (check.kind === 'min') out.minLength = check.value
      if (check.kind === 'max') out.maxLength = check.value
    }
    return withDescription(out)
  }
  if (schema instanceof z.ZodNumber) {
    const out: JsonSchema = { type: def.checks.some(c => c.kind === 'int') ? 'integer' : 'number' }
    for (const check of def.checks) {
      if (check.kind === 'min') out[check.inclusive ? 'minimum' : 'exclusiveMinimum'] = check.value
      if (check.kind === 'max') out[check.inclusive ? 'maximum' : 'exclusiveMaximum'] = check.value
    }
    return withDescription(out)
  }
  if (schema instanceof z.ZodBoolean) return withDescription({ type: 'boolean' })
  if (schema instanceof z.ZodLiteral) return withDescription({ const: def.value })
  if (schema instanceof z.ZodEnum) return withDescription({ type: 'string', enum: def.values })
  if (schema instanceof z.ZodArray) {
    const out: JsonSchema = { type: 'array', items: toJsonSchema(def.type) }
    if (def.minLength) out.minItems = def.minLength.value
    return withDescription(out)
  }
  if (schema instanceof z.ZodRecord) return withDescription({ type: 'object', additionalProperties: toJsonSchema(def.valueType) })
  if (schema instanceof z.ZodOptional) return toJsonSchema(def.innerType)
  if (schema instanceof z.ZodObject) {
    const properties: Record<string, JsonSchema> = {}
    const required: string[] = []
    for (const [key, value] of Object.entries(schema.shape as Record<string, z.ZodTypeAny>)) {
      properties[key] = toJsonSchema(value)
      if (!value.isOptional()) required.push(key)
    }
    return withDescription({ type: 'object', properties, required, additionalProperties: false })
  }
  throw new Error(`toJsonSchema: unsupported zod type ${def.typeName}`)
}

import fs from 'fs'
import path from 'path'
import { paths } from '../paths'
import { exportedSchemas } from '../schema'
import { toJsonSchema } from '../schema/jsonSchema'
import { stableStringify } from '../util'

/** Writes JSON Schema files so non-TypeScript agents and editors can validate modpipe files. */
export const exportSchemas = (outDir = paths.schemaJsonDir) => {
  fs.mkdirSync(outDir, { recursive: true })
  const written: string[] = []
  for (const [name, schema] of Object.entries(exportedSchemas)) {
    const file = path.join(outDir, `${name}.schema.json`)
    fs.writeFileSync(file, stableStringify({ $schema: 'http://json-schema.org/draft-07/schema#', title: `modpipe ${name}`, ...toJsonSchema(schema) }), 'utf8')
    written.push(file)
  }
  return written
}

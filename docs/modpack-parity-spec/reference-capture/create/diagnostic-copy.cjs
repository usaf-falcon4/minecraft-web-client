const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const nbt = require('prismarine-nbt')

// Call only after the integrated server has saved and quit.
async function main () {
  const original = path.resolve(process.argv[2])
  const copy = path.join(path.dirname(original), 'Reference Diagnostics')
  if (fs.existsSync(copy)) throw new Error('Diagnostic world already exists')
  fs.cpSync(original, copy, { recursive: true })
  const file = path.join(copy, 'level.dat')
  const { parsed } = await nbt.parse(fs.readFileSync(file))
  const data = parsed.value.Data.value
  data.LevelName.value = 'Reference Diagnostics'
  data.allowCommands.value = 1
  fs.writeFileSync(file, zlib.gzipSync(nbt.writeUncompressed(parsed)))
}
main().catch(err => { console.error(err); process.exitCode = 1 })

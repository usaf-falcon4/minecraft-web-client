// Only registry mappings and synthetic player inventory leave the temporary save.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const nbt = require('prismarine-nbt')

async function main() {
  const root = process.argv[2] || fs.readFileSync(path.join(__dirname, '../../../../.tmp/voltz-capture/scratch.txt'), 'utf8').trim()
  const game = path.join(root, 'game')
  const level = path.join(game, 'saves', 'VoltzReference', 'level.dat')
  const data = nbt.simplify((await nbt.parse(fs.readFileSync(level))).parsed)
  const blocks = {}, items = {}
  for (const { K, V } of data.FML.ItemData) {
    const type = K.charCodeAt(0)
    assert.ok(type === 1 || type === 2)
    const target = type === 1 ? blocks : items
    const key = K.slice(1)
    assert.ok(!Object.hasOwn(target, key))
    target[key] = V
  }
  const match = {}
  for (const [kind, map] of Object.entries({ items, blocks })) {
    const raw = JSON.parse(fs.readFileSync(path.join(game, 'reference-' + kind + '.json')))
    assert.deepEqual(Object.keys(map).sort(),Object.keys(raw).sort())
    match[kind] = Object.keys(map).every(key => map[key] === raw[key])
    if (!match[kind]) assert.ok(Object.values(raw).every(id => id === -1))
  }
  const messages = fs.readFileSync(path.join(root, 'console.log'), 'utf8')
  const dimensions = [...new Set(Array.from(messages.matchAll(/Loading dimension (-?\d+) \(VoltzReference\)/g), m => Number(m[1])))].sort((a,b) => a-b)
  const player = data.Data.Player
  const lookup = new Map(Object.entries(items).map(([name, id]) => [id,name]))
  const inventory = player?.Inventory?.map(s => [s.Slot,[lookup.get(s.id),s.Damage,s.Count]])
  const saved = {
    persistedItemIds: Object.keys(items).length,
    persistedBlockIds: Object.keys(blocks).length,
    persistedModEntries: data.FML.ModList.length,
    observerNumericIdsMatchSaved: match,
    loadedDimensionLogIds: dimensions,
    gameType: data.Data.GameType,
    spawn: [data.Data.SpawnX, data.Data.SpawnY, data.Data.SpawnZ],
    ...(inventory ? { savedPlayerMainInventory: inventory } : {}),
    unexpectedErrorDuringShutdown: messages.includes('Description: Unexpected error')
  }
  fs.writeFileSync(path.join(game, 'reference-saved-ids.json'), JSON.stringify({items,blocks}) + '\n')
  fs.writeFileSync(path.join(game, 'reference-save-check.json'), JSON.stringify(saved) + '\n')
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })

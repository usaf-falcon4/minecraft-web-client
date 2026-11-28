const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const nbt = require('prismarine-nbt')

async function main () {
  const bytes = fs.readFileSync(process.argv[2])
  const out = process.argv[3]
  const { parsed } = await nbt.parse(bytes)
  const { Data: data, fml } = nbt.simplify(parsed)
  if (data.GameType !== 0 || data.allowCommands !== 0 || String(data.WorldGenSettings.seed) !== '20261128') {
    throw new Error('Expected the fixed-seed, commands-off Survival reference')
  }
  const write = (name, value) => fs.writeFileSync(path.join(out, name), JSON.stringify(value, null, 2) + '\n')
  write('world.json', {
    source: 'Fresh integrated-server level.dat after orderly Save and Quit',
    levelDatSha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    dataVersion: data.DataVersion, version: data.Version.Name,
    seed: String(data.WorldGenSettings.seed), generateFeatures: data.WorldGenSettings.generate_features,
    bonusChest: data.WorldGenSettings.bonus_chest, mode: data.GameType, allowCommands: data.allowCommands,
    difficulty: data.Difficulty, spawn: [data.SpawnX, data.SpawnY, data.SpawnZ],
    player: data.Player && { position: data.Player.Pos, health: data.Player.Health, food: data.Player.foodLevel,
      inventory: data.Player.Inventory.map(({ Slot, id, Count }) => ({ Slot, id, Count })) },
    dataPacks: data.DataPacks, modList: fml.LoadingModList,
    registryCounts: Object.fromEntries(Object.entries(fml.Registries).sort().map(([id, r]) => [id, r.ids.length]))
  })
  const rows = Object.entries(fml.Registries).sort().flatMap(([registry, data]) =>
    data.ids.map(({ K: id, V: number }) => JSON.stringify({ registry, id, number })))
  fs.writeFileSync(path.join(out, 'registry-ids.jsonl'), rows.join('\n') + '\n')
  const details = Object.fromEntries(Object.entries(fml.Registries).sort().map(([key, { ids, ...other }]) => [key, other]))
  write('registry-metadata.json', details)
}
main().catch(err => { console.error(err); process.exitCode = 1 })

"""Export observed gameplay data only. Run after the disposable Forge client exits."""
import collections
import hashlib
import json
import sys
from pathlib import Path


repo = Path(__file__).resolve().parents[4]
root = Path(sys.argv[1]) if len(sys.argv)>1 else Path((repo / ".tmp/voltz-capture/scratch.txt").read_text())
game = root / "game"
target = Path(sys.argv[2]) if len(sys.argv) > 2 else root / "reviewed-exports"
target.mkdir(exist_ok=True)


def read(name):
    return json.loads((game / f"reference-{name}.json").read_bytes())


def save(name, data):
    (target / name).write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")


def digest(data):
    return hashlib.sha256(json.dumps(data, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()


def compress_recipes(rows):
    # The same expanded ore dictionary entry occurs in thousands of ingredient slots.
    tables = []
    lookup = {}
    for row in rows:
        if "slots" in row:
            ids = []
            for slot in row["slots"]:
                key = json.dumps(slot, separators=(",", ":"))
                if key not in lookup:
                    lookup[key] = len(tables)
                    tables.append(slot)
                ids.append(lookup[key])
            row["slots"] = ids
    return {"slotValues": tables, "recipes": rows}


mods = read("mods")
assert mods.pop("parityreferenceobserver") == "1"
assert len(mods) == 91 and mods["Forge"] == "10.13.4.1614"
saved = read("saved-ids")
items, blocks, dimensions = saved["items"], saved["blocks"], read("dimensions")
save("save-check.json", read("save-check"))
assert "minecraft:stone" in items and "minecraft:stone" in blocks and "0" in dimensions
save("registries.json", dict(mods=mods, items=items, blocks=blocks, dimensions=dimensions))
world = read("world")
assert world["seed"] == 20261128 and world["mode"] == "SURVIVAL"
world_rows = read("world-recipes")
client_rows = read("recipes")
assert len(world_rows) > 0
save("crafting.json", compress_recipes(world_rows.copy()))
world_rows = read("world-recipes")
summary = {"world": world, "mods":len(mods), "items": len(items), "blocks":len(blocks),
           "dimensionRegistrations":len(dimensions), "clientRecipes":len(client_rows),
           "worldRecipes":len(world_rows), "worldRowsWithSlots":sum("slots" in r for r in world_rows),
           "partialRowErrors":sum("partial" in r for r in world_rows),
           "recipeClasses":dict(collections.Counter(r["class"] for r in world_rows)),
           "clientOrderedRecipeDigest":digest(client_rows),
           "worldOrderedRecipeDigest":digest(world_rows)}
world_dir = game / "saves/VoltzReference"
for packet in sorted(world_dir.rglob("*.json")):
    if packet.name.lower() != "questdatabase.json":
        continue
    active = json.loads(packet.read_bytes())
    parts = {k:{"count":len(active[k]),"digest":digest(active[k])}
             for k in ("questDatabase:9","questLines:9") if k in active}
    quests = []
    for quest in active["questDatabase:9"].values():
        quests.append({"id":quest["questID:3"],"requires":quest["preRequisites:11"],
                       "tasks":[t.get("taskID:8") for t in quest["tasks:9"].values()],
                       "rewards":[r.get("rewardID:8") for r in quest["rewards:9"].values()]})
    assert len({q["id"] for q in quests}) == len(quests)
    save("quest-graph.json",sorted(quests,key=lambda q:q["id"]))
    defaults = {}
    for source in sorted((game / "config/betterquesting").glob("DefaultQuest*.json")):
        default = json.loads(source.read_bytes())
        defaults[source.name] = {k:{"count":len(default[k]),"digest":digest(default[k]),
                                    "matchesSaved":default[k]==active[k]} for k in parts}
        original_ids = {q["questID:3"] for q in default["questDatabase:9"].values()}
        defaults[source.name]["sameQuestIds"] = original_ids == {q["id"] for q in quests}
    summary["savedBetterQuesting"] = {"sections":parts,"defaults":defaults}
if (game / "reference-world-dimensions.json").exists():
    dimensions = read("world-dimensions")
    ores = read("ores")
    smelting = sorted(read("smelting"),key=lambda r:json.dumps(r,sort_keys=True))
    save("world-registries.json",dict(dimensions=dimensions,ores=ores,smelting=smelting))
    summary.update(worldDimensions=len(dimensions),oreNames=len(ores),smeltingRecipes=len(smelting))
if (game / "reference-action.json").exists():
    summary["survivalAction"] = read("action")
files = [json.loads(row) for row in (repo / "docs/modpack-parity-spec/evidence/source-files.jsonl").read_text(encoding="utf8").splitlines()]
source, = (Path.home() / "curseforge/minecraft/Instances").glob("Voltz*")
matched = 0
for row in files:
    if row["pack"] == "voltz":
        assert hashlib.sha256((source / row["path"]).read_bytes()).hexdigest() == row["sha256"], row["path"]
        matched += 1
summary["originalSourceRowsReverified"] = matched
save("summary.json",summary)

"""Compare the effective server data with the uninstrumented save and summarize recipe conflicts."""

import argparse
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path


HERE = Path(__file__).resolve().parent
CASES = [
    "farmersdelight:carrot_crate",
    "quark:building/crafting/compressed/carrot_crate",
    "cgm:workbench",
    "create:crafting/materials/andesite_alloy",
    "create:crafting/materials/andesite_alloy_from_zinc",
    "create:pressing/iron_ingot",
]


def inspect(file, baseline):
    encoded = file.read_bytes()
    data = json.loads(gzip.decompress(encoded))
    if data["schema"] != 1 or data["hook"] != "ServerStartedEvent" or data["seed"] != 20261128:
        raise ValueError("Expected a complete server-start payload for seed 20261128")
    before = defaultdict(set)
    for line in baseline.read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        before[row["registry"]].add(row["id"])
    registries = data["registries"]
    changes = {}
    for key, keys in before.items():
        if key not in registries:
            changes[key] = {"status": "unavailable through server RegistryAccess"}
        else:
            current = set(registries[key]["keys"])
            changes[key] = {"added": sorted(current - keys), "absent": sorted(keys - current)}
    unresolved = []
    for key, registry in registries.items():
        ids = set(registry["keys"])
        if len(ids) != len(registry["keys"]):
            raise ValueError(f"Duplicate registry key in {key}")
        for tag, members in registry["tags"].items():
            missing = set(members) - ids
            if missing:
                unresolved.append({"registry": key, "tag": tag, "unresolvedIds": sorted(missing)})
    recipes = data["recipes"]
    layers = data["recipeResourceLayers"]
    cases = {}
    for recipe_id in CASES:
        domain, path = recipe_id.split(":", 1)
        cases[recipe_id] = {"active": recipe_id in recipes,
                            "resourceLayers": layers.get(f"{domain}:recipes/{path}.json", []),
                            "loaded": recipes.get(recipe_id)}
    return {
        "serverExportSha256": sha256(encoded).hexdigest(),
        "registryCount": len(registries),
        "tagCount": sum(len(reg["tags"]) for reg in registries.values()),
        "unresolvedTagMembers": unresolved,
        "baselineComparison": changes,
        "activeRecipeIds": len(recipes),
        "activeRecipeTypes": dict(sorted(Counter(r["type"] for r in recipes.values()).items())),
        "previewOrSlotErrors": [key for key, r in recipes.items() if "previewOrSlotsError" in r],
        "wireEncodingErrors": [key for key, r in recipes.items() if "wireError" in r],
        "candidateRecipeResources": len(layers),
        "recipeResourcePathsWithMultipleLayers": sum(len(r) > 1 for r in layers.values()),
        "selectedPacks": data["selectedPacks"],
        "cases": cases,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("capture", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--baseline", type=Path, default=HERE.parent / "create/registry-ids.jsonl")
    args = parser.parse_args()
    args.output.write_text(json.dumps(inspect(args.capture, args.baseline), indent=2) + "\n",
                           encoding="utf-8", newline="\n")

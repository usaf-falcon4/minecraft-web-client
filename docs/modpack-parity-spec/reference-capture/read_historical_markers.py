"""Emit only allowlisted observations from existing Forge logs, without copying them."""

import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import re


PATTERNS = {
    "forgeVersion": r"\bMinecraftForge v([0-9.]+) Initialized\b",
    "loaderSuccessMods": r"\bForge Mod Loader has successfully loaded (\d+) mods\b",
    "integratedServerVersion": r"\bStarting integrated minecraft server version ([0-9.]+)\b",
    "dimensionLoad": r"\bLoading dimension (-?\d+) ",
    "overworldPreparation": r"\bPreparing start region for dimension (minecraft:overworld)\b",
    "recipeLogValue": r"\bLoaded (\d+) recipes\b",
    "chiselingRecipes": r"\bLoaded (\d+) chiseling recipes\b",
    "jeiIngredientLogValue": r"\bAdded (\d+) ingredients\b",
    "recipeAdvancementsRemoved": r"\bRemoved (\d+) recipe advancements\b",
    "advancementLogValue": r"\bLoaded (\d+) advancements\b",
    "stopRequested": r"\b(Stopping server)\s*$",
}


def observe(source):
    raw = source.read_bytes()
    matches = defaultdict(list)
    plugins = defaultdict(dict)
    registration = re.compile(
        r"\bRegistering (recipes|ingredients|item subtypes|fluid subtypes|categories): "
        r"([a-z0-9_.-]+:[a-z0-9_./-]+) \.\.\.\s*$"
    )
    patterns = {name: re.compile(pattern) for name, pattern in PATTERNS.items()}
    for line_no, line in enumerate(raw.decode("utf-8", errors="replace").splitlines(), 1):
        if event := registration.search(line):
            stage, identifier = event.groups()
            plugins[identifier].setdefault(stage, line_no)
        for name, pattern in patterns.items():
            match = pattern.search(line)
            if match:
                matches[name].append({"line": line_no, "value": match[1]})
    return {
        "source": "logs/latest.log",
        "sourceSha256": hashlib.sha256(raw).hexdigest(),
        "markers": dict(matches),
        "jeiRegistrationFirstLineByStage": dict(sorted(plugins.items())),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inventory", type=Path,
                        default=Path(__file__).resolve().parents[1] / "evidence/inventory.json")
    parser.add_argument("--output", type=Path, help="by default, print the JSON")
    args = parser.parse_args()
    packs = json.loads(args.inventory.read_text(encoding="utf-8"))["packs"]
    document = {
        "basis": "Historical installation logs. Values are dated only by their source file and its digest.",
        "limits": "A marker records what the named log reported. It does not identify all active content, certify current pack bytes or verify fresh Survival progression.",
        "packs": {name: observe(Path(pack["sourceRoot"]).expanduser() / "logs/latest.log")
                  for name, pack in packs.items()},
    }
    serialized = json.dumps(document, indent=2) + "\n"
    if args.output:
        args.output.write_text(serialized, encoding="utf-8", newline="\n")
    else:
        print(serialized, end="")


if __name__ == "__main__":
    main()

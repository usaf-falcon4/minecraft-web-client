"""Compare configuration file bytes from a disposable Forge run with the pinned inventory."""

import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import tempfile


def digest(file):
    return sha256(file.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", choices=["voltz", "create-guns-boats"])
    parser.add_argument("game", type=Path, help="game directory of an isolated run under the system temp directory")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    game = args.game.resolve(strict=True)
    temp_roots = [Path(tempfile.gettempdir()).resolve(), (Path.home() / "AppData/Local/Temp").resolve()]
    if not any(game.is_relative_to(root) for root in temp_roots) or not (game / "mods").is_dir():
        parser.error("Expected a disposable Forge game directory under the system temp directory")
    inventory = Path(__file__).resolve().parents[1] / "evidence/source-files.jsonl"
    configs = {}
    historical = defaultdict(set)
    for line in inventory.read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        if row["pack"] != args.pack:
            continue
        if row["category"] == "config":
            configs[row["path"]] = row["sha256"]
        elif row["category"] == "world-serverconfig":
            suffix = row["path"].split("/serverconfig/", 1)[1]
            historical[suffix].add(row["sha256"])
    matches = []
    for rel, original in sorted(configs.items()):
        path = game / rel
        current = digest(path) if path.is_file() else None
        # An installation may contain JEI world bookmarks or user-specific file names.
        # Use the digest of the indexed relative path for joining against its local ledger.
        matches.append({
            "sourcePathSha256": sha256(rel.encode("utf-8")).hexdigest(),
            "indexedSha256": original,
            "observedSha256": current,
            "state": "absent" if current is None else "matching" if current == original else "different",
        })
    worlds = []
    for directory in sorted((game / "saves").glob("*/serverconfig")):
        by_file = []
        for path in sorted(directory.rglob("*")):
            if not path.is_file() or path.is_symlink():
                continue
            rel = path.relative_to(directory).as_posix()
            current = digest(path)
            by_file.append({"file": rel, "sha256": current,
                            "indexedDistinctValues": len(historical.get(rel, set())),
                            "matchesAnyIndexedWorldValue": current in historical.get(rel, set())})
        level = directory.parent / "level.dat"
        worlds.append({"levelDatSha256": digest(level) if level.is_file() else None, "files": by_file})
    document = {
        "basis": "File bytes at capture time. A matching file does not establish which keys Forge or a mod consumed.",
        "pack": args.pack,
        "counts": dict(Counter(row["state"] for row in matches)),
        "indexedGlobalConfigs": matches,
        "freshWorldServerConfigs": worlds,
    }
    args.output.write_text(json.dumps(document, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()

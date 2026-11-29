"""Verify the research package. Add --sources to compare against both installed packs."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile


HERE = Path(__file__).resolve().parent
RESEARCH = HERE.parent
DOCS = RESEARCH.parent
MANIFEST = RESEARCH / "evidence/deliverable-manifest.json"


def fingerprint(path):
    hasher = sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            hasher.update(block)
    return hasher.hexdigest()


def check(condition, message):
    if not condition:
        raise ValueError(message)


def is_local_render(path):
    """Job captures and reference screenshots render mod assets: gitignored, never packaged."""
    parts = path.relative_to(DOCS).parts
    if path.suffix != ".png" or parts[0] != RESEARCH.name:
        return False
    return (parts[1] == "reference-capture"
            or len(parts) == 5 and parts[1] == "jobs" and parts[3] == "captures")


def is_package_file(path):
    return path.is_file() and "__pycache__" not in path.parts


def verify_package(archive):
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    # Every research file must be listed. Other work shares docs/superpowers, so only the
    # documents the manifest lists from that folder belong to the package.
    required = {f.resolve() for f in RESEARCH.rglob("*") if is_package_file(f) and not is_local_render(f)}
    seen = {MANIFEST.resolve()}
    for row in manifest["files"]:
        path = (RESEARCH / row["path"]).resolve()
        listable = path in required or path.is_relative_to(DOCS / "superpowers") and is_package_file(path)
        check(listable and path not in seen, f"Unexpected, duplicate or missing path {row['path']}")
        seen.add(path)
        check(path.stat().st_size == row["bytes"] and fingerprint(path) == row["sha256"],
              f"Changed file {row['path']}")
    check(required <= seen, f"Unlisted files {required - seen}")
    if archive:
        with ZipFile(archive) as bundle:
            names = {f.relative_to(DOCS).as_posix() for f in seen}
            check(len(bundle.namelist()) == len(names) and set(bundle.namelist()) == names,
                  "ZIP file list differs from the handoff")
            for name in names:
                check(sha256(bundle.read(name)).hexdigest() == fingerprint(DOCS / name),
                      f"ZIP member differs: {name}")
    return len(seen)


def verify_sources():
    evidence = RESEARCH / "evidence"
    inventories = json.loads((evidence / "inventory.json").read_text(encoding="utf-8"))["packs"]
    roots = {key: Path(value["sourceRoot"]).expanduser().resolve() for key, value in inventories.items()}
    checked = set()
    for line in (evidence / "source-files.jsonl").read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        root = roots[row["pack"]]
        path = (root / row["path"]).resolve()
        check(path.is_relative_to(root) and path not in checked, "Invalid source inventory path")
        check(path.stat().st_size == row["bytes"] and fingerprint(path) == row["sha256"],
              f"Source differs from the sealed inventory in {row['pack']}, category {row['category']}")
        checked.add(path)
    for script, record in [("read_historical_markers.py", "historical-markers.json"),
                           ("read_input_reference.py", "installed-inputs.json")]:
        actual = json.loads(subprocess.check_output([sys.executable, str(HERE / script)]))
        expected = json.loads((HERE / record).read_text(encoding="utf-8"))
        check(actual == expected, f"Original profile changed since capture of {record}")
    return len(checked)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--sources", action="store_true")
    args = parser.parse_args()
    result = {"documentFilesChecked": verify_package(args.archive)}
    if args.sources:
        result["pinnedInputFilesChecked"] = verify_sources()
        result["historicalAndInputCapturesReproduced"] = True
    print(json.dumps(result))

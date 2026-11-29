"""Summarize the built-in 1.19.2 F3+L ZIP without copying names, UUIDs or machine details."""

import argparse
from collections import Counter
import csv
import hashlib
import io
import json
from pathlib import Path
import re
from zipfile import ZipFile


def inspect(path):
    result = {
        "producer": "Minecraft 1.19.2 F3+L in disposable diagnostic world",
        "archiveSha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "gamerules": {}, "levels": {}, "sampleRows": {},
    }
    with ZipFile(path) as archive:
        for line in archive.read("server/gamerules.txt").decode("utf-8").splitlines():
            if match := re.fullmatch(r"([a-zA-Z0-9_.:-]+)=(true|false|-?[0-9]+)", line):
                result["gamerules"][match[1]] = match[2]
        for name in archive.namelist():
            level = re.fullmatch(r"server/levels/([a-z0-9_.-]+)/([a-z0-9_./-]+)/(entities|block_entities)\.csv", name)
            metric = re.fullmatch(r"(server|client)/metrics/(ticking|gpu|jvm|chunk_rendering)\.csv", name)
            if metric:
                with archive.open(name) as raw:
                    reader = csv.reader(io.TextIOWrapper(raw, encoding="utf-8", newline=""))
                    next(reader)
                    result["sampleRows"][name] = sum(1 for _ in reader)
            elif level:
                counts = Counter()
                with archive.open(name) as raw:
                    for row in csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8", newline="")):
                        kind = row["type"]
                        if not re.fullmatch(r"[a-z0-9_.-]+:[a-z0-9_./-]+|<canary_sleeping>", kind):
                            kind = "(other)"
                        counts[kind] += 1
                key = level[1] + ":" + level[2]
                result["levels"].setdefault(key, {})[level[3]] = dict(sorted(counts.items()))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_text(json.dumps(inspect(args.archive), indent=2) + "\n", encoding="utf-8", newline="\n")

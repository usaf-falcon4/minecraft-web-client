"""Capture game key bindings and selected display settings from the two pinned profiles."""

from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import sys


def inspect(root):
    data = (root / "options.txt").read_bytes()
    bindings = {}
    by_input = defaultdict(list)
    display = {}
    for line in data.decode("utf-8-sig").splitlines():
        key, separator, value = line.partition(":")
        if not separator:
            continue
        if key.startswith("key_"):
            if not re.fullmatch(r"[A-Za-z0-9_.$ ()\[\]+/\-]+", key):
                raise ValueError("Unrecognized action name")
            if not re.fullmatch(r"-?\d+|key\.[a-z0-9.]+(?::[A-Z]+)?", value):
                raise ValueError(f"Unrecognized binding for {key}")
            if key in bindings:
                raise ValueError(f"Duplicate action name {key}")
            bindings[key] = value
            if value not in ("0", "key.keyboard.unknown"):
                by_input[value].append(key)
        elif key in ("fancyGraphics", "graphicsMode", "lang") and re.fullmatch(r"[A-Za-z_0-9]+", value):
            display[key] = value
        elif key in ("resourcePacks", "incompatibleResourcePacks"):
            # Report counts only. User-defined paths and pack names can be personal.
            packs = json.loads(value)
            if not isinstance(packs, list):
                raise ValueError(f"Expected list in {key}")
            display[key + "Listed"] = len(packs)
    return {
        "source": "options.txt",
        "sha256": sha256(data).hexdigest(),
        "bindings": dict(sorted(bindings.items())),
        "sharedAssignedInputs": {
            key: sorted(actions) for key, actions in sorted(by_input.items()) if len(actions) > 1
        },
        "display": display,
    }


if __name__ == "__main__":
    evidence = Path(__file__).resolve().parents[1] / "evidence/inventory.json"
    packs = json.loads(evidence.read_text(encoding="utf-8"))["packs"]
    json.dump({
        "basis": "Installed player profile. Clean defaults and input-context conflicts require separate observation.",
        "packs": {name: inspect(Path(pack["sourceRoot"]).expanduser()) for name, pack in packs.items()},
    }, sys.stdout, indent=2)
    print()

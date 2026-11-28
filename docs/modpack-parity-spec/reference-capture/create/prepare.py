"""Prepare a new temporary Forge client from the inventoried pack and vanilla/Forge manifests."""
import hashlib
import json
import shutil
import sys
import tempfile
from pathlib import Path

pack, install = map(Path, sys.argv[1:3])
out = Path(tempfile.mkdtemp(prefix="create-forge-reference-"))
game = out / "game"
libs = out / "libraries"
game.mkdir()
def copy(src, dst, algorithm=None, digest=None):
    if algorithm:
        with src.open("rb") as stream:
            if hashlib.file_digest(stream, algorithm).hexdigest() != digest:
                raise ValueError(f"Digest mismatch for {src.name}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dst)

def manifest(version):
    return json.loads((install / "versions" / version / (version + ".json")).read_text())

evidence = Path(__file__).resolve().parents[2] / "evidence" / "source-files.jsonl"
categories = {"mods", "runtime-bootstrap-binary", "config"}
capture_baseline = "--capture-baseline" in sys.argv[3:]
if not capture_baseline:
    categories.update({"schematics", "resourcepacks", "shaderpacks"})
for line in evidence.read_text().splitlines():
    row = json.loads(line)
    rel = row["path"]
    if row["pack"] != "create-guns-boats" or row["category"] not in categories:
        continue
    if rel.startswith("config/voicechat/") and (capture_baseline or Path(rel).name not in {
        "voicechat-server.properties", "translations.properties"
    }):
        continue
    if rel.startswith("config/jei/world/") or rel.endswith(".bak"):
        continue
    copy(pack / rel, game / rel, "sha256", row["sha256"])
vanilla, forge = manifest("1.19.2"), manifest("forge-43.4.0")
classpath = {}
for lib in forge["libraries"] + vanilla["libraries"]:
    if lib.get("rules") and not any(r["action"] == "allow" and r.get("os", {}).get("name", "windows") == "windows" for r in lib["rules"]):
        continue
    a = lib["downloads"]["artifact"]
    parts = lib["name"].split(":")
    key = (*parts[:2], *parts[3:])
    if key in classpath:
        continue
    target = libs / a["path"]
    copy(install / "libraries" / a["path"], target, "sha1", a["sha1"])
    classpath[key] = str(target)
# Forge discovers the installer-produced game and language provider artifacts by Maven path.
for prefix in ("net/minecraft/client", "net/minecraftforge/forge", "net/minecraftforge/fmlcore",
               "net/minecraftforge/javafmllanguage", "net/minecraftforge/mclanguage", "net/minecraftforge/lowcodelanguage"):
    for src in (install / "libraries" / prefix).glob("1.19.2-*/*.jar"):
        if prefix.endswith("/client") or src.parent.name.endswith("-43.4.0"):
            copy(src, libs / src.relative_to(install / "libraries"))
client = out / "forge-43.4.0.jar"
copy(install / "versions/forge-43.4.0/forge-43.4.0.jar", client)
assets = out / "assets"
idx = vanilla["assetIndex"]
index = Path("indexes") / (idx["id"] + ".json")
copy(install / "assets" / index, assets / index, "sha1", idx["sha1"])
for obj in json.loads((assets / index).read_text())["objects"].values():
    sha = obj["hash"]
    rel = Path("objects") / sha[:2] / sha
    if not (assets / rel).exists():
        copy(install / "assets" / rel, assets / rel, "sha1", sha)
args = ["-Xms512m", "-Xmx4g", "-Duser.home=" + str(out / "home"), "-Djava.io.tmpdir=" + str(out / "temp"),
        "-Dforge.logging.markers=REGISTRIES,REGISTRYDUMP"]
(out / "home").mkdir()
(out / "temp").mkdir()
for arg in forge["arguments"]["jvm"]:
    args.append(arg.replace("${library_directory}", str(libs)).replace("${classpath_separator}", ";").replace("${version_name}", "forge-43.4.0"))
args += ["-cp", ";".join([*classpath.values(), str(client)]), forge["mainClass"], *forge["arguments"]["game"],
         "--gameDir", str(game), "--assetsDir", str(assets), "--assetIndex", idx["id"], "--version", "forge-43.4.0",
         "--username", "ReferencePlayer", "--accessToken", "0", "--uuid", "00000000000040008000000000000001", "--userType", "legacy"]
(out / "client.args").write_text("\n".join('"' + a.replace("\\", "/") + '"' for a in args), encoding="utf-8")
print(out)

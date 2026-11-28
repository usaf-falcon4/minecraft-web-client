import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile


repo = Path(__file__).resolve().parents[4]
base = Path.home() / "curseforge/minecraft"
install = base / "Install"
source, = (base / "Instances").glob("Voltz*")
manifest = repo / "docs/modpack-parity-spec/evidence/source-files.jsonl"
scratch_file = repo / ".tmp/voltz-capture/scratch.txt"
scratch_file.parent.mkdir(parents=True, exist_ok=True)
version = "forge-10.13.4.1614"


def profile(name):
    return json.loads((install / "versions" / name / (name + ".json")).read_text())


if sys.argv[1] == "prepare":
    scratch = Path(tempfile.mkdtemp(prefix="mc-voltz-reference-"))
    scratch_file.write_text(str(scratch))
    game = scratch / "game"
    game.mkdir()
    rows = [json.loads(line) for line in manifest.read_text(encoding="utf8").splitlines()]
    excluded = {"config/cofh/core/friends.cfg", "config/xaeropatreon.txt",
                "config/BetterInvalidSession.cfg", "config/craftpresence.properties"}
    copied = 0
    for row in rows:
        if row["pack"] != "voltz" or row["path"] in excluded:
            continue
        rel = Path(row["path"])
        assert rel.parts[0] in {"mods", "config", "resources"} and ".." not in rel.parts
        payload = (source / rel).read_bytes()
        assert hashlib.sha256(payload).hexdigest() == row["sha256"], rel
        (game / rel).parent.mkdir(parents=True, exist_ok=True)
        (game / rel).write_bytes(payload)
        copied += 1
    natives = scratch / "natives"
    natives.mkdir()
    libs = install / "libraries"
    classpath = {}
    for entry in profile(version)["libraries"]:
        group, artifact, num = entry["name"].split(":")
        classpath[group, artifact] = libs / group.replace(".", "/") / artifact / num / f"{artifact}-{num}.jar"
    for entry in profile("1.7.10")["libraries"]:
        data = entry["downloads"]
        if "artifact" in data:
            key = tuple(entry["name"].split(":")[:2])
            classpath.setdefault(key, libs / data["artifact"]["path"])
        native = entry.get("natives", {}).get("windows")
        if native:
            archive = libs / data["classifiers"][native.replace("${arch}", "64")]["path"]
            with zipfile.ZipFile(archive) as stream:
                for item in stream.namelist():
                    if item.lower().endswith(".dll"):
                        (natives / Path(item).name).write_bytes(stream.read(item))
    paths = [*classpath.values(), install / "versions/1.7.10/1.7.10.jar"]
    assert all(p.is_file() for p in paths)
    (scratch / "classpath").write_text(os.pathsep.join(map(str, paths)))
    assets = scratch / "assets"
    index_file = install / "assets/indexes/1.7.10.json"
    (assets / "indexes").mkdir(parents=True)
    shutil.copyfile(index_file, assets / "indexes/1.7.10.json")
    missing = 0
    for item in json.loads(index_file.read_bytes())["objects"].values():
        digest = item["hash"]
        rel = Path("objects") / digest[:2] / digest
        if not (install / "assets" / rel).is_file():
            missing += 1
            continue
        if not (assets / rel).exists():
            (assets / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(install / "assets" / rel, assets / rel)
    print(f"copied={copied} missing_index_entries={missing} classpath={len(paths)}")
elif sys.argv[1] == "observe":
    scratch = Path(scratch_file.read_text())
    classes = scratch / "observer-classes"
    classes.mkdir(exist_ok=True)
    javac = next((install / "runtime/java-runtime-beta").rglob("javac.exe"))
    subprocess.run([str(javac), "--release", "8", "-cp", (scratch / "classpath").read_text(),
                    "-d", str(classes), str(Path(__file__).with_name("ReferenceObserver.java"))], check=True)
    with zipfile.ZipFile(scratch / "game/mods/reference-observer.jar", "w") as archive:
        for item in classes.rglob("*.class"):
            archive.write(item, item.relative_to(classes))
elif sys.argv[1] == "run":
    scratch = Path(scratch_file.read_text())
    game = scratch / "game"
    java = install / "runtime/jre-legacy/windows-x64/jre-legacy/bin/java.exe"
    args = [str(java), "-Xmx4G", "-Djava.library.path=" + str(scratch / "natives"),
            "-Duser.home=" + str(scratch), "-cp", (scratch / "classpath").read_text(),
            "net.minecraft.launchwrapper.Launch", "--username", "ReferencePlayer",
            "--version", version, "--gameDir", str(game), "--assetsDir", str(scratch / "assets"),
            "--assetIndex", "1.7.10", "--uuid", "00000000000040008000000000000001",
            "--accessToken", "0", "--userProperties", "{}", "--userType", "legacy",
            "--tweakClass", "cpw.mods.fml.common.launcher.FMLTweaker"]
    with (scratch / "console.log").open("wb") as log:
        run = subprocess.Popen(args, cwd=game, stdout=log, stderr=log,
                               creationflags=subprocess.CREATE_NO_WINDOW)
    (scratch / "pid").write_text(str(run.pid))
    print("Started isolated Forge process", run.pid, flush=True)
    sys.exit(run.wait())

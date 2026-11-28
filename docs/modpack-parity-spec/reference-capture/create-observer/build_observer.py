"""Build the observer JAR outside the game. Install only into a stopped disposable client."""

import argparse
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, is_zipfile


METADATA = '''modLoader="javafml"
loaderVersion="[43,44)"
license="All rights reserved"
[[mods]]
modId="parityrecipeobserver"
version="1"
displayName="Parity Recipe Observer"
'''


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("install", type=Path, help="CurseForge Minecraft Install directory")
    parser.add_argument("profile", type=Path, help="scratch directory produced by create/prepare.py")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    source = Path(__file__).resolve().with_name("RecipeObserver.java")
    compiler = next((args.install / "runtime/java-runtime-gamma").rglob("javac.exe"))
    libraries = sorted(path for path in (args.profile / "libraries").rglob("*.jar") if is_zipfile(path))
    libraries.sort(key=lambda p: not p.name.endswith("-srg.jar"))
    if not any(p.name == "forge-1.19.2-43.4.0-universal.jar" for p in libraries):
        parser.error("Expected Forge 43.4.0 libraries in the scratch directory")
    with TemporaryDirectory() as name:
        temporary = Path(name)
        classpath = ";".join(p.resolve().as_posix() for p in libraries)
        options = temporary / "compile.args"
        options.write_text(f'--release 17\n-proc:none\n-cp\n"{classpath}"\n-d\n'
                           f'"{temporary.as_posix()}"\n"{source.as_posix()}"\n', encoding="utf-8")
        subprocess.run([str(compiler), "@" + str(options)], check=True)
        with ZipFile(args.output, "w", compression=ZIP_DEFLATED) as archive:
            archive.writestr("META-INF/mods.toml", METADATA)
            for file in sorted(temporary.rglob("*.class")):
                archive.write(file, file.relative_to(temporary).as_posix())

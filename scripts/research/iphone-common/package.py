"""Prepare an immutable-layout local copy for the iPhone portal."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[3]
PATHS = ["docs/research/" + name for name in ("iphone-common", "r1", "r2a", "r2b", "r2c", "r2d", "r2e")]

def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args])

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("ref")
    parser.add_argument("output", type=Path, help="A new directory")
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists():
        parser.error("The output directory already exists")
    head = git("rev-parse", "--verify", "--end-of-options", args.ref + "^{commit}").decode().strip()
    tree = git("rev-parse", head + "^{tree}").decode().strip()
    archive = git("archive", head, "--", *PATHS)
    with tempfile.TemporaryDirectory(dir=output.parent) as temporary:
        stage = Path(temporary) / "deliver"
        stage.mkdir()
        with tarfile.open(fileobj=io.BytesIO(archive)) as source:
            source.extractall(stage, filter="data")
        manifest = {}
        for path in sorted(stage.rglob("*")):
            if path.is_file():
                manifest[path.relative_to(stage).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
        portal = stage / "docs/research/iphone-common"
        if "docs/research/iphone-common/index.html" not in manifest:
            parser.error("The selected revision has no portal")
        (portal / "build.json").write_text(json.dumps(
            {"head": head, "tree": tree, "sha256": manifest}, indent=2) + "\n", encoding="utf-8")
        stage.rename(output)

if __name__ == "__main__":
    main()

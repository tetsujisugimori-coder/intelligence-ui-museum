"""Prepare an immutable-layout local copy for the iPhone portal."""
import argparse
import hashlib
from html.parser import HTMLParser
import io
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[3]
PATHS = ["docs/research/" + name for name in ("iphone-common", "r1", "r2a", "r2b", "r2c", "r2d", "r2e")]
EXHIBIT_INDEX = Path("apps/v11/index.html")

def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args])

class ExhibitAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.files = {EXHIBIT_INDEX.as_posix()}

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        if tag == "script":
            source = attributes.get("src")
        elif tag == "link" and attributes.get("rel") == "stylesheet":
            source = attributes.get("href")
        else:
            return
        if not source:
            return
        url = urlsplit(source)
        filename = Path(url.path)
        if url.scheme or url.netloc or filename.name != url.path or filename.suffix not in {".js", ".css"}:
            raise ValueError(f"Unexpected exhibit asset: {source}")
        self.files.add((EXHIBIT_INDEX.parent / filename).as_posix())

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
    exhibit = ExhibitAssets()
    exhibit.feed(git("show", head + ":" + EXHIBIT_INDEX.as_posix()).decode("utf-8"))
    archive = git("archive", head, "--", *PATHS, *sorted(exhibit.files))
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

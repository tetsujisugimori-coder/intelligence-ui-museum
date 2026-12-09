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
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[3]
PATHS = ["docs/research/" + name for name in ("iphone-common", "r1", "r2a", "r2b", "r2c", "r2d", "r2e")]
EXTENDED = ["docs/research/" + name for name in
            ("r2f", "r3", "r3-phase2", "ui-taxonomy-switch", "ui-taxonomy-phase2-j1")]
DRAFT_PATHS = ["docs/research/r4", "docs/research/r2e/protocol.mjs", "docs/research/r2f/experiment.mjs"]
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

def revision(ref):
    head = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").decode().strip()
    tree = git("rev-parse", head + "^{tree}").decode().strip()
    return {"head": head, "tree": tree}


def extract(commit, target, paths):
    with tarfile.open(fileobj=io.BytesIO(git("archive", commit, "--", *paths))) as source:
        source.extractall(target, filter="data")


def checksums(target):
    return {path.relative_to(target).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in sorted(target.rglob("*")) if path.is_file()}


def prepare(site, main, draft):
    exhibit = ExhibitAssets()
    exhibit.feed(git("show", main["head"] + ":" + EXHIBIT_INDEX.as_posix()).decode("utf-8"))
    optional = git("ls-tree", "--name-only", main["head"], "--", *EXTENDED).decode().splitlines()
    extract(main["head"], site, [*PATHS, *optional, *sorted(exhibit.files)])
    if draft:
        with tempfile.TemporaryDirectory() as temporary:
            origin = Path(temporary)
            extract(draft["head"], origin, DRAFT_PATHS)
            research = origin / "docs/research"
            for file in research.rglob("*"):
                if file.is_file() and not file.name.endswith(".test.mjs"):
                    dest = site / "docs/draft-r4" / file.relative_to(research)
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    dest.write_bytes(file.read_bytes())
    for unused in site.rglob("*.test.mjs"):
        unused.unlink()
    portal = site / "docs/research/iphone-common"
    build = {**main, "draft": draft, "sha256": checksums(site)}
    (portal / "build.json").write_text(json.dumps(build, indent=2) + "\n", encoding="utf-8")


def write_kit(stage, output, main, draft):
    tool_dir = Path(__file__).parent
    for name in ("serve.py", "verify.py", "START-IPHONE.cmd"):
        data = (tool_dir / name).read_bytes()
        if name.endswith(".cmd"):
            data = data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
        (stage / name).write_bytes(data)
    guide = stage / "site/docs/research/iphone-common/PORTAL.md"
    (stage / "README.md").write_bytes(guide.read_bytes())
    package = {**main, "draft": draft, "schemaVersion": 2, "files": checksums(stage)}
    (stage / "manifest.json").write_text(json.dumps(package, indent=2) + "\n", encoding="utf-8")
    with ZipFile(output, "x", ZIP_DEFLATED) as archive:
        for path in sorted(stage.rglob("*")):
            if path.is_file():
                entry = ZipInfo(path.relative_to(stage).as_posix())
                entry.compress_type = ZIP_DEFLATED
                archive.writestr(entry, path.read_bytes())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("ref")
    parser.add_argument("output", type=Path, help="A new directory or ZIP file")
    parser.add_argument("--draft", help="Fixed R4 study sample revision")
    parser.add_argument("--zip", action="store_true", help="Package the server, launcher and checksum script")
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists():
        parser.error("The selected output already exists")
    main_id = revision(args.ref)
    draft = revision(args.draft) if args.draft else None
    with tempfile.TemporaryDirectory(dir=output.parent) as temporary:
        stage = Path(temporary) / "deliver"
        if args.zip:
            prepare(stage / "site", main_id, draft)
            write_kit(stage, output, main_id, draft)
        else:
            prepare(stage, main_id, draft)
            stage.rename(output)


if __name__ == "__main__":
    main()

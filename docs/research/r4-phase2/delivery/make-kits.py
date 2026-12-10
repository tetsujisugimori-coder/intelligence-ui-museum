"""Assemble separate Windows and iPhone trial kits from committed assets."""
import argparse
from hashlib import sha256
import io
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

PORTAL = "9a6f1e0fc008504b6fe24a530baf793194c58e12"
R4_FIRST = "b16aebcdc03d74a300e39bf54b378b4b03e41313"
PORTAL_DIR = "scripts/research/iphone-common"
STUDIO_DIR = "docs/research/r4-phase2"
STUDIO_FILES = ("index.html", "studio.css", "page.mjs", "model.mjs", "README.md", "ACCEPTANCE.md")
ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path)
    parser.add_argument("revision")
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()

    def git(*argv):
        return subprocess.check_output(["git", "-C", str(args.repo.resolve()), *argv])

    def revision(ref):
        head = git("rev-parse", "--verify", ref + "^{commit}").decode().strip()
        return {"head": head, "tree": git("rev-parse", head + "^{tree}").decode().strip()}

    studio = revision(args.revision)
    for kind in ("Windows", "iPhone"):
        with tempfile.TemporaryDirectory() as folder:
            stage = Path(folder)
            site = stage / "site"
            site.mkdir()
            if kind == "iPhone":
                bundle_script = stage / "portal-tools"
                bundle_script.mkdir()
                for name in ("package.py", "serve.py", "verify.py", "START-IPHONE.cmd"):
                    (bundle_script / name).write_bytes(git("show", f"{PORTAL}:{PORTAL_DIR}/{name}"))
                # package.py looks up refs using its Git working tree.
                scope = {"__file__": str(bundle_script / "package.py"), "__name__": "ium_portal"}
                exec((bundle_script / "package.py").read_bytes(), scope)
                scope["ROOT"] = args.repo.resolve()
                scope["prepare"](site, revision(PORTAL), revision(R4_FIRST))
                for file in bundle_script.iterdir():
                    file.unlink()
                bundle_script.rmdir()

            paths = [f"{STUDIO_DIR}/{name}" for name in STUDIO_FILES]
            archive_bytes = git("archive", studio["head"], "--", *paths)
            with tarfile.open(fileobj=io.BytesIO(archive_bytes)) as archive:
                archive.extractall(site, filter="data")
            (stage / "serve.py").write_bytes(git("show", f"{PORTAL}:{PORTAL_DIR}/serve.py"))
            (stage / "verify.py").write_bytes(git("show", f"{PORTAL}:{PORTAL_DIR}/verify.py"))
            launcher = '@echo off\r\ncd /d "%~dp0"\r\npy -3 serve.py %*\r\n'
            (stage / "START-STUDIO.cmd").write_bytes(launcher.encode("ascii"))
            for name in ("TRIAL.md", "README.md"):
                (stage / name).write_bytes((ROOT / name).read_bytes())
            (site / "index.html").write_text(
                '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
                '<title>Intelligent UI Museum 実機試験</title><h1>Intelligent UI Museum 実機試験</h1><ul>'
                '<li><a href="./docs/research/r4-phase2/">R4第2次 UI組立工房</a></li>' +
                ('<li><a href="./docs/research/iphone-common/">共通試験票・R4第1次</a></li>' if kind == "iPhone" else "") +
                '</ul></html>\n', encoding="utf-8")
            files = {p.relative_to(stage).as_posix(): p.read_bytes()
                     for p in sorted(stage.rglob("*")) if p.is_file()}
            meta = {"schemaVersion": 1, "kit": kind, "studio": studio}
            if kind == "iPhone":
                meta.update({"portal": revision(PORTAL), "r4Phase1": revision(R4_FIRST)})
            meta["sizes"] = {name: len(data) for name, data in files.items()}
            meta["files"] = {name: sha256(data).hexdigest() for name, data in files.items()}
            files["manifest.json"] = (json.dumps(meta, indent=2) + "\n").encode()
            destination = args.destination / f"IUM-R4-Phase2-{kind}-{studio['head'][:8]}.zip"
            with ZipFile(destination, "x", ZIP_DEFLATED) as archive:
                for name, data in files.items():
                    archive.writestr(name, data)
            with ZipFile(destination) as archive:
                if archive.testzip() is not None:
                    raise SystemExit("ZIP integrity check failed")
            print(destination, destination.stat().st_size, sha256(destination.read_bytes()).hexdigest())


if __name__ == "__main__":
    main()

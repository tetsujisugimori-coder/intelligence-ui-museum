"""Assemble fixed research and iPhone packages from Git objects."""
import argparse
from hashlib import sha256
import importlib.util
import io
import json
import os
from pathlib import Path
import tarfile
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[3]
SPEC = importlib.util.spec_from_file_location("iphone_package", ROOT / "scripts/research/iphone-common/package.py")
portal = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(portal)

BASE_TESTS = [
    ["IP-08", "基本部品図鑑の検索・詳細・復帰", "../r2a/"],
    ["IP-09", "関係図と双方向逆引き・図に依存しない操作", "../r2b/"],
    ["IP-10", "回答形式比較・予算の取消と確定", "../r2f/"],
    ["IP-11", "R3第1次：焦点・模擬イベント・再評価", "../r3/"],
    ["IP-12", "R3第2次：複数ターン・取消・確定・JSON再生", "../r3-phase2/"],
    ["IP-13", "R1/J1：切替・検索語とID保持・異常時のR1維持", "../ui-taxonomy-switch/"],
]
DRAFT_TEST = ["IP-14", "R4 Draft：部品追加・削除、ポート接続、共有状態、確認・取消・確定、JSON、狭幅・表の操作",
              "../../draft-r4/r4/"]
SUFFIXES = {".css", ".csv", ".html", ".js", ".json", ".mjs", ".png", ".svg", ".webp", ".jpg"}
SERVE = """import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import ssl

parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int, default=8765)
parser.add_argument('--bind', default='127.0.0.1')
parser.add_argument('--cert')
parser.add_argument('--key')
args = parser.parse_args()
if bool(args.cert) != bool(args.key):
    parser.error('Set both --cert and --key')
directory = Path(__file__).with_name('site')
if not directory.is_dir():
    parser.error('The site directory is missing')
def handler(*a, **kw):
    return SimpleHTTPRequestHandler(*a, directory=str(directory), **kw)
with ThreadingHTTPServer((args.bind, args.port), handler) as server:
    scheme = 'http'
    if args.cert:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(args.cert, args.key)
        server.socket = context.wrap_socket(server.socket, server_side=True)
        scheme = 'https'
    print(f'{scheme}://{args.bind}:{args.port}  |  Ctrl+C to stop', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
"""
VERIFY = """from hashlib import sha256
import json
from pathlib import Path
root = Path(__file__).parent
manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
found = {p.relative_to(root).as_posix(): sha256(p.read_bytes()).hexdigest()
         for p in root.rglob('*') if p.is_file() and p.name != 'manifest.json'}
if found != manifest['files']:
    raise SystemExit('FAIL: file set or SHA-256 differs')
print(f"PASS: {len(found)} file SHA-256 values")
"""
START = """@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python serve.py %*
) else (
  py -3 serve.py %*
)
"""
MAIN_GUIDE = r"""# iPhone共通試験キット

展開したフォルダーで `py -3 verify.py` を実行し、目録と資材を照合します。`start.cmd` はWindows PCのlocalhostだけで起動します。iPhoneから使う場合は所有者のLANで PowerShell から `.\start.cmd --bind 0.0.0.0` を実行し、iPhoneで `http://<PCのLAN側IP>:8765/docs/research/iphone-common/` を開きます。試験後は起動窓のCtrl+Cで停止します。WindowsのLANファイアウォールが必要な場合は所有者のプライベートネットワークを使用してください。

LAN HTTPは通常安全なコンテキストになりません。R1読込・整合検証を使うR2-A/B/CとR1/J1は、Web Cryptoを使えるLAN HTTPSへ切り替えてください。HTTPSは `.\start.cmd --bind 0.0.0.0 --cert <PEM証明書> --key <PEM鍵>`。iPhoneで信頼済みで接続先名/IPに適合する証明書を指定します。証明書・鍵は同梱していません。iPhone上の信頼確認が済みWeb Cryptoが利用可能と表示されてから該当項目を開始します。LAN HTTPSを準備できない項目はBLOCKED、実機で行っていない項目はNOT_TESTEDです。

ポータルで配信識別と試験票を確認し、端末・Safariの版、画面向き、文字拡大、入力方式、VoiceOver、証拠ファイル名を記入してから書き出します。R4は別固定版のDraft試料です。main側の試験合否に合算しません。
"""
DRAFT_GUIDE = """# Windows用 UI組立工房

ZIPを展開し `py -3 verify.py` でファイルを照合します。Windowsで `start.cmd` を開き、Edge等で表示されたポートの `http://127.0.0.1:8765/docs/research/r4/` にアクセスします。Ctrl+Cで停止します。Python 3が必要です。架空データのみでオフライン操作できます。正式CI原ZIPではありません。

50,000円を入力して候補とグラフを見比べます。「差分を確認」→「明示確定」で受領と再評価が記録されます。接続設定で「旅行教材・foreignBudget」をChartのbudgetへつなぎ替えると単位不一致を確認できます。
"""

def identity(ref):
    head = portal.git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").decode().strip()
    tree = portal.git("rev-parse", head + "^{tree}").decode().strip()
    return {"head": head, "tree": tree}

def extract(head, dest, paths):
    with tarfile.open(fileobj=io.BytesIO(portal.git("archive", head, "--", *paths))) as archive:
        archive.extractall(dest, filter="data")

def contents(root):
    return {path.relative_to(root).as_posix(): sha256(path.read_bytes()).hexdigest()
            for path in sorted(root.rglob("*")) if path.is_file()}

def write_json(path, payload):
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def draft_files(draft, dest, nested):
    with tempfile.TemporaryDirectory() as scratch:
        origin = Path(scratch)
        extract(draft["head"], origin, ["docs/research/r4", "docs/research/r2e/protocol.mjs",
                "docs/research/r2f/experiment.mjs"])
        origin = origin / "docs/research"
        for file in sorted(origin.rglob("*")):
            if file.is_file() and file.suffix in SUFFIXES and not file.name.endswith(".test.mjs"):
                target = dest / ("docs/draft-r4" if nested else "docs/research") / file.relative_to(origin)
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(file.read_bytes())

def update_portal(site, main, draft, has_switch):
    portal_dir = site / "docs/research/iphone-common"
    tests = list(BASE_TESTS)
    if not has_switch:
        tests[-1] = ["IP-13", "R1/J1切替図鑑を含むmainの固定配信を待機"]
    tests += [DRAFT_TEST] if draft else []
    source = (portal_dir / "portal.js").read_text(encoding="utf-8")
    source = source.replace("const secure =", "tests.push(..." + json.dumps(tests, ensure_ascii=False) + ");\nconst secure =")
    switch = "true" if has_switch else "false"
    source = source.replace("if(id==='IP-04' && !secure)",
                            "if((id==='IP-13' && !" + switch + ") || (['IP-04','IP-08','IP-09','IP-13'].includes(id) && !secure))")
    source = source.replace("IP-04は環境BLOCKED。信頼済みのLAN HTTPSで再確認してください。",
                            "IP-04・08・09・13は環境BLOCKED。R1原票の照合にもWeb Cryptoが必要です。信頼済みLAN HTTPSで再確認してください。")
    source = source.replace("  build=candidate;", """  build=candidate;
  if (candidate.draft) {
    const p = document.createElement('p');
    p.textContent = '別枠 R4 Draft ' + candidate.draft.head + ' ／ tree ' + candidate.draft.tree;
    byId('version').after(p);
  }""")
    (portal_dir / "portal.js").write_text(source, encoding="utf-8")
    old_build = portal_dir / "build.json"
    old_build.unlink(missing_ok=True)
    for path in site.rglob("*.test.mjs"):
        path.unlink()
    write_json(old_build, {**main, "draft": draft, "sha256": contents(site)})

def package(output, main, draft):
    with tempfile.TemporaryDirectory() as scratch:
        folder = Path(scratch)
        site = folder / "site"
        has_switch = False
        if main:
            exhibit = portal.ExhibitAssets()
            exhibit.feed(portal.git("show", main["head"] + ":" + portal.EXHIBIT_INDEX.as_posix()).decode("utf-8"))
            paths = portal.PATHS + sorted(exhibit.files) + ["docs/research/" + name for name in
                ("r2f", "r3", "r3-phase2", "ui-taxonomy-phase2-j1")]
            switch_path = "docs/research/ui-taxonomy-switch"
            has_switch = bool(portal.git("ls-tree", "--name-only", main["head"], "--", switch_path).strip())
            if has_switch:
                paths.append(switch_path)
            extract(main["head"], site, paths)
        if draft:
            draft_files(draft, site, nested=bool(main))
        if main:
            update_portal(site, main, draft, has_switch)
        (folder / "serve.py").write_text(SERVE, encoding="utf-8")
        (folder / "verify.py").write_text(VERIFY, encoding="utf-8")
        (folder / "start.cmd").write_bytes(START.replace("\n", "\r\n").encode("ascii"))
        (folder / "README.md").write_text(MAIN_GUIDE if main else DRAFT_GUIDE, encoding="utf-8")
        write_json(folder / "manifest.json", {"main": main, "r4Draft": draft, "files": contents(folder)})
        temp = output.with_suffix(".tmp")
        with ZipFile(temp, "x", ZIP_DEFLATED) as archive:
            for name in sorted([*contents(folder)]):
                archive.write(folder / name, name)
        os.replace(temp, output)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--main")
    parser.add_argument("--r4")
    args = parser.parse_args()
    if not args.main and not args.r4:
        parser.error("Supply --main or --r4")
    if args.output.exists():
        parser.error("Choose a new output path")
    package(args.output.resolve(), identity(args.main) if args.main else None, identity(args.r4) if args.r4 else None)

if __name__ == "__main__":
    main()

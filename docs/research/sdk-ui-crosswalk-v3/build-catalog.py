"""Generate the V3 catalog from canonical V2; do not change V2."""
from pathlib import Path
import argparse, subprocess, tempfile, hashlib, json, sys, re
PIN="1c72449b67c1ee49bdac398646b882b544ef3955"
FIX="ba962407121d68c26efcc00efda21d125a171979"
ROOT="https://github.com/tetsujisugimori-coder/intelligence-ui-museum"
V2="docs/research/sdk-ui-crosswalk-v2"
DATE="2026-12-15"
D="公式SDK直接利用"; E="公式SDK相当の独自実装"; C="複数部品による組み合わせ"; M="Museum独自部品"; N="未実装"; U="未観測"; X="判定不能"
TAX={
 D:"対象展示のソースまたは公式実物見本でSDK利用を確認。v10・v11・公式見本を別に扱う。",
 E:"操作契約の同等性を裏付けられた独自実装。見た目や単一動作で認定しない。第3次の認定なし。",
 C:"複数要素の組み合わせを示す。実装形態と公式SDKとの同等性は別。",
 M:"固定展示ソースに基づくMuseum独自実装。公式依存を推定しない。",
 N:"台帳範囲と対象で実装なしをソース確認したときだけ使用。見つからないだけなら未観測。",
 U:"専用展示の存在・実機・到達などの観測証拠がない。存在しないことの証明ではない。",
 X:"比較上の候補や部分一致で、同等性を判定できない。"
}
examples={
 "Select":"選択肢を持つ選択部品。入力IDと表示テキスト、値確定と明示送信を別に記録する。",
 "SelectControl":"選択器を開くトリガー。候補一覧と確定処理はホスト側。クリックだけで選択完了としない。",
 "TextLink":"リンク表示、押下、遷移要求、到達を分ける。行先の内容を確認できない場合はUNKNOWN。",
}
def run(repo,out,payload=None):
 out.mkdir(parents=True,exist_ok=True)
 def show(path,ref=PIN):
  return subprocess.check_output(["git","-C",str(repo),"show",f"{ref}:{path}"])
 original=json.loads(show(V2+"/input.json"))
 assert [len(original[k]) for k in ("families","components","definitions","exhibits","relations")]==[29,40,17,171,246]
 data=json.loads(json.dumps(original))
 lock=json.loads(show("apps/v10/package-lock.json",FIX))
 sdk_version=lock["packages"]["node_modules/@openai/apps-sdk-ui"]["version"]
 assert sdk_version=="0.2.2"
 sources={r["id"]:r["source"] for r in data["exhibits"]}
 direct={r["component"]:r for r in data["relations"] if r["status"]==D}
 assert set(direct)==set(("Alert","Badge","Button","Select","Switch","Tooltip"))
 assert len(sources)==171 and all(v.startswith(ROOT+"/blob/") for v in sources.values())
 for k in ("families","components","exhibits","definitions"):
  for r in data[k]:
   n=r["id"]
   if k=="exhibits":
    r.update({"実装区分":M,"展示系列":"v11","展示ID":n,"SDKパッケージ":"使用なし（固定ソースの独自実装）","SDKバージョン":"対象外","コンポーネント名":r["name"],"実装根拠":r["source"],"確認日":DATE,"使用例":r["operation"],"参照資料":r["source"]})
   elif k in ("families","components"):
    fam=r["id"] if k=="families" else r["family"]
    v11=[x for x in data["relations"] if x.get("family")==fam and x.get("exhibits")]
    ids=list(dict.fromkeys(i for x in v11 for i in x["exhibits"]))
    actual = n in direct
    r.update({"実装区分":X if ids else U,"公式見本":("固定見本のソースで公式部品を確認" if n in {"Select","SelectControl","TextLink"} else "系統別の固定見本・公式公開ソースを参照。公開APIの全派生を操作確認したわけではない"),"展示系列":"公式固定見本／Museum v10・v11を別判定","展示ID":f"v11 比較候補 {', '.join(ids)}（各公開部品との直接対応ではない）" if ids else "v11 専用展示の証拠未取得","SDKパッケージ":"@openai/apps-sdk-ui（公式）","SDKバージョン":sdk_version,"コンポーネント名":r.get("public_names",n),"確認日":DATE,"参照資料":r["source"],
    "実装根拠":r["source"],"v10直接利用":D if actual else U,"v11比較":X if ids else U,
    "使用例":examples.get(n,r.get("description","公式公開ソースの実例を参照。"))})
    if actual:
      r.update({"v10実装ソース":direct[n]["source"],"v10依存固定":ROOT+f"/blob/{FIX}/apps/v10/package-lock.json","v10展示ID":"V2台帳に個別IDの記録なし"})
   else:
    r.update({"実装区分":X,"展示系列":"R1/R2-A 定義（実装部品とは別）","SDKパッケージ":"対象外","SDKバージョン":"対象外","コンポーネント名":r["name"],"確認日":DATE,"実装根拠":"定義台帳。実装判定は結び付いた展示を参照。","参照資料":r["source"],"使用例":r.get("description")})
 for e in data["relations"]:
  k=e.get("kind")
  e["実装区分"]=D if k==D else M if k=="Museum独自実装" else U if k=="専用展示未確認" else X
  e["確認日"]=DATE
  if k==D:
   e.update({"SDKパッケージ":"@openai/apps-sdk-ui","SDKバージョン":sdk_version,"展示系列":"v10","コンポーネント名":e["component"]})
 data["v3_taxonomy"]=TAX
 data["v3_evidence"]={"v2_head":PIN,"v2_tree":subprocess.check_output(["git","-C",str(repo),"rev-parse",PIN+"^{tree}"],text=True).strip(),"museum_pin":FIX,"reviewed_ledger_on":DATE,"package_version":sdk_version,"scope":"固定ソースと台帳を確認。物理機器・全展示動作・対話・部品単位の同等性は未検証。","v10_direct_names":sorted(direct),"v11_direct_count":0}
 data["comparison"]["extension"]="V2の合成教材。実AI連携・実機・正式CIの合格ではない。"
 with tempfile.TemporaryDirectory() as tmp:
  p=Path(tmp)
  for f in ("shell.html","app.js","generate.py","OPENAI-APPS-SDK-UI-LICENSE.txt"):
   (p/f).write_bytes(show(V2+"/"+f))
  (p/"input.json").write_text(json.dumps(data,ensure_ascii=False))
  if payload:
   for name in ("official-v1.html","THIRD_PARTY_NOTICES.txt"):
    (p/name).write_bytes((payload/name).read_bytes())
  gen=(p/"generate.py").read_text().replace("IUM-Component-Crosswalk-V2.html","IUM-Component-Crosswalk-V3.html").replace("IUM-Component-Crosswalk-Static.html","IUM-Component-Crosswalk-V3-Static.html")
  (p/"generate.py").write_text(gen)
  shell=(p/"shell.html").read_text().replace("RESEARCH V2","RESEARCH V3").replace("<h1>UI部品・分類対応図鑑</h1>","<h1>公式SDK比較図鑑 第3次</h1>")
  from html import escape
  guide="<details><summary>7つの実装区分・判定基準</summary><dl>"+''.join("<dt>"+escape(k)+"</dt><dd>"+escape(v)+"</dd>" for k,v in TAX.items())+"</dl></details>"
  intro='<p>SDKパッケージ <strong>@openai/apps-sdk-ui 0.2.2</strong> は展示系列とは別の版です。固定ソース上の公式SDK直接利用は <strong>v10の6部品・v11の0部品</strong>。公式の実物見本はこの数に含めません。</p><p>確認日：2026年12月15日（固定ソース・台帳の照合）。研究候補と未観測は公式SDK利用・同等性を意味しません。</p>'+guide
  shell=shell.replace('<main id="main">','<main id="main">'+intro).replace("実装方式<select","比較する実装区分<select").replace("選択器を開くトリガ","選択器を開くトリガ")
  (p/"shell.html").write_text(shell)
  app=(p/"app.js").read_text()
  app=app.replace("r.flatMap(x=>[x.implementation,...matches(selected,x.id).flatMap(e=>ids(e.implementation))])","r.flatMap(x=>[x['実装区分'],x['v10直接利用']=== '公式SDK直接利用'?x['v10直接利用']:null,...matches(selected,x.id).map(e=>e['実装区分'])])")
  app=app.replace("r.implementation===im||e.some(o=>ids(o.implementation).includes(im))","r['実装区分']===im||(im==='公式SDK直接利用'&&r['v10直接利用']===im)||e.some(o=>o['実装区分']===im)")
  app=app.replace("[z.status,z.scope,z.basis]", "[z['実装区分'],z.status,z.scope,z.basis]")
  (p/"app.js").write_text(app)
  subprocess.run([sys.executable,str(p/"generate.py"),str(out)],check=True)
  for n in ("IUM-Component-Crosswalk-V3.html","IUM-Component-Crosswalk-V3-Static.html"):
   path=out/n
   s=path.read_text().replace("｜ 29系統","｜ 29系統")
   if not payload and n.endswith("V3.html"):
    s=s.replace('前版の実SDK見本は','固定の実物HTMLは未同梱です。前版の実SDK見本のソースは')
   path.write_text(s)
  (out/"CATALOG-ACCEPTANCE.md").write_text("""# 比較図鑑の先行受入契約（研究限定）
固定V2と同じ主識別子と四種類の件数29/40/17/171。246件の関係を削除しない。実装区分の追加は外観推測禁止。v10の直接観測は固定ソース・依存LOCKの6部品のみ。v11は固定展示171件からの集計で、今回の全件実操作試験と混ぜない。
正例：SelectControlの完全一致検索から研究候補への逆引き、TextLinkが専用展示未観測、Badgeがv10公式直接利用かつv11専用展示未観測、展示IDで出典・操作例を確認。負例：公式機能の存在を全Museum公式SDK利用にしない、未観測を未実装にしない、比較候補の集合を直接対応と読まない。
静的版はJS・ネットなしで閲覧。操作版の検索・区分絞り込み・全件出力・逆引き。PC/携帯幅・キー操作のクラウド試験と物理Safari/Windows/VoiceOver、正式CI・保全は区分。固定公式見本を組み込む場合、V2に定義したハッシュと依存ライセンスの一致必須。組み込めない場合、出典リンクと保留を明示し実物確認をPASSにしない。
""")
def main():
 ap=argparse.ArgumentParser()
 ap.add_argument("--repo",type=Path,required=True)
 ap.add_argument("--out",type=Path,required=True)
 ap.add_argument("--payload",type=Path)
 a=ap.parse_args()
 run(a.repo.resolve(),a.out.resolve(),a.payload)
if __name__=="__main__":main()

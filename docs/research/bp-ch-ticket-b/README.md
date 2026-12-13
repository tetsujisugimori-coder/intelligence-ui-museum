# BP〜CH：共通試験票B案の残件
旧版の同形式合成対照とは異なる、Loading Museum CX〜DMで発行済みの開始票（7対象・110試行）を閲覧用に解釈する。正式原本の移行、実機結果の承認、構成の信頼認定はしない。所有者の原票を保存・公開しない。
- 入力はブラウザー内。UNKNOWN/NOT_TESTEDをPASSに昇格させない。元形式のコピーはJSONを再直列化せず入力全バイトを返す。
- 一致試験の原票：Loading-Museum-CX-DM-iPhone-test.json（開始票、SHA-256 764c9e3a4adaa34ebd114595202d2e499cc59007da05cfe6e356bb0ffaa9e931）。別のファイルが構造に適合しても来歴の証明にはならない。
- 互換試験: `cat loading-start.js loading-start.test-source.cjs | node - "<入手済み開始票>"`。
- 配布生成: `python build.py OUTPUT FIXED_HEAD FIXED_TREE GENERATION_TIME`。HTMLは単体、ネットワーク不要。両HTMLの生成元は同じでも内容・ハッシュは別に扱う。

同じ配布生成器から、R5固定版 `74607b4951831a81add338dada8282a53546f3c7` の旅行予算シナリオをR4方式で観測するHTMLも作れる。R5/R3/R2D/R2Eの正本は固定Gitから読み出す。R4本体の編集・保存状態は変更せず、実AIは呼ばない。比較画面のデータ表示と、複数ターンの操作ログと、解釈用の論理ツリーは別。R5の固定コミットを取得してから生成する。

# 共通試験票 B 案：合成試料の閲覧専用試作 0.1.0

実行日 2026-12-12 JST。Work Cloud の担当 `/root/common` が、GitHub connector とローカル Node を使用した。正本候補は #122。製品供給・実機受入・D 案採用を意味しない。

## 試作の契約
試験項目の共通欄は ID・結果・観測・異常分類。正式受入は別欄で初期値 UNKNOWN。追加要素は元票全体に保持し、共通欄を修正した場合、元票に戻す機能はないため拒否する。この方式は各プロジェクトの正式な検証器を代替しない。実データでは使わない。

判定案：PASS は基準達成、FAIL は達成しなかった証拠あり、PARTIAL は一部だけ達成、HOLD は判定・進行を留保、BLOCKED は前提不足で実施できない、NOT_TESTED は未実施、UNKNOWN は実施・観測等から判定できない。HOLD は通常受入判断側で扱い、試験結果にも使う場合は理由必須という追加規則が必要。現試作はその理由検証を実装していない。機能判定・観測・異常分類・受入を区別し、原証拠を結果だけで代用しない。

## 比較したソース
- Intelligent UI Museum #121 の固定 HEAD `9a6f1e0fc008504b6fe24a530baf793194c58e12`、`docs/research/iphone-common/ticket.mjs`。v2 は build、端末情報、tests、完全性検査を持つ。PASS/FAIL/PARTIAL/BLOCKED/NOT_TESTED。
- Loading Museum #110 の固定 HEAD `f9ca290330a037fbe29bdc4e90b18f0c0a9adac6`、`tools/iphone-portal/public/state.mjs`、`portal.mjs`。schema 1 は sessions・target・試行・履歴・rows を保持。記録済み判定は PASS/FAIL/UNKNOWN、未試行の表示は NOT_TESTED。
- この試料は上記に似せた最小合成 JSON であり、実際の完全な export からの変換は未実施。特に IUM checksum、Loading の session/履歴と行の整合性は未検査。元形式に戻しても完全性や実利用可能性の証明ではない。

## 確認
`node test.mjs` と `python3 schema-test.py`（jsonschema 4.26.0）。縮小スキーマ 0.1.0 の形式検証・2件の不正判定拒否を確認。ID一意性と元票との一致は別の意味検査。各1件×2試料で変換・往復・未知拡張の保持 2/2。未知結果、重複 ID、未知版、途中欠損 JSON、共通欄変更後の復元を拒否する負対照を実行。件数が極めて少なく汎用的な成功率としない。Chromium / WebKit、実機、正式 CI、独立審査は未実施。Node のみの確認。

## 未実施と次の検証
完全な版・来歴項目を備える JSON Schema、version/tree/ZIP ハッシュ・実行主体・来歴・前提・手順・期待結果・証拠参照の共通契約、元票検証器と接続、編集の双方向反映、異常分類の検証、旧版移行、信頼境界、実際の2案件の合成完全票、独立審査を次工程とする。ブラウザー版による分類差は #122 の過去補助試験を参照し、当試作の再現試験として扱わない。B 案継続を暫定提案し、費用対効果の定量比較前に D 案への移行を判断しない。

# 新旧分類切替図鑑

リポジトリのルートで `python3 -m http.server 8000 --bind 127.0.0.1` を実行し、`http://127.0.0.1:8000/docs/research/ui-taxonomy-switch/` を開く。固定入力の照合にWeb Cryptoを使うため、ループバックまたは信頼済みHTTPSで開く。

既存R1 v1と研究候補J1を切り替えると、検索語と選択した展示IDは共通で、分類フィルターは各版に復元される。J1の各行は展示IDとscopeKeyで識別する。分類候補は未採用。候補対応をR1観測関係の集計に加えない。

入力の版と確認項目は[受入契約](ACCEPTANCE.md)を参照。

# UI構成関係図鑑（R2-B）

[Issue #88](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/88)・[親Issue #81](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/81)。分類研究は別の [Issue #89](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/89)。

リポジトリのルートを同じオリジンから配信します。外部サービス、追加依存、実AI/API接続は不要です。

```sh
python3 -m http.server --bind 127.0.0.1 8768
```

開く場所は `http://127.0.0.1:8768/docs/research/r2b/index.html` です。ハッシュ検証の Web Crypto を使うため、OS上で直接ファイルを開く代わりに localhost または HTTPS を使ってください。

- 最初の展示は #132。部品を選ぶと中心が変わり、展示へ戻ったり同じ部品を使う別の展示を探したりできます。
- 一覧表示はグラフと同じ対象・辺です。「関係と根拠へ進む」で出典アンカーを展開できます。タグは分類情報であり、共有キーではありません。
- グラフで省略がある場合は「次を展開」。全体表示は展示分類・Visualizeで集約し、関係種別の絞り込みは周辺表示で使います。画面が狭い場合は一覧またはグラフ内スクロールを利用できます。
- 「前の選択へ」は中心変更だけの履歴、ブラウザーの戻るは表示条件変更を含む履歴です。既存展示とR2-Aは元の入口に移動し、戻るとURLで状態を復元します。

## 正本と件数

R2-Aの同一オリジン入力検証・R1 v1リリースピン（10ファイル、SHA-256・バイト数）と共通索引をそのまま利用します。既存展示171、基本部品17定義/16観測、複合型14定義の202ノード。元700関係行（uses 617、contains 81、shares-key 2）を **639の方向付きグループ**（617/21/1）に投影します。辺は元の方向、1件ごとの根拠展示ID、出典、状態を保ちます。共有キーの2行（#132、#139）は別の実装とキーであり、互換性や一般仕様ではありません。Linkの0件はこのR1内の観測数であり、機能不存在の主張ではありません。

## 将来の分類データとの境界

ノードのIDは `exhibit:<id>`、`basic:<id>`、`composite:<id>`。ラベルや分類名はIDに使いません。`buildGraph`で正本投影し、`neighborhood`と`overview`は表示投影だけを行います。将来の分類は、別版の入力で安定IDにファミリー・亜型・別名を多対多に重ねる設計です。正式採用までは別の研究データとして管理し、元の辺や根拠を改変しません。共起や類似を構成辺として作成していません。

## 検証

```sh
node --test scripts/research/r2b/contract.test.mjs
python3 scripts/research/r2b/oracle.py
PLAYWRIGHT_MODULE=/path/to/pinned/playwright node scripts/research/r2b/browser.cjs
```

正式CIのテスト依存は既存v11ロックのPlaywrightで、本体依存ではありません。独立Python実装は製品モジュールを読み込まず、全方向辺、各根拠展示、全中心の1/2階層を元データから計算します。ブラウザーはグラフ・一覧のDOMを原票の関係と照合し、2件の共有キー根拠の保持とフィルター後の片方表示も検査します。正式CIでは既存R2-Aマトリクスと展示の回帰も実施します。実機Safari、VoiceOver、OS拡大等をPlaywright結果で代用しません。

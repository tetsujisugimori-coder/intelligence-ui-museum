# 組み合わせ分析室 R2-C

リポジトリのルートで `python3 -m http.server --bind 127.0.0.1 8768` を起動し、`http://127.0.0.1:8768/docs/research/r2c/` を開きます。展示の絞り込み後、マトリクスのセルで2部品を選択するか、根拠欄で任意の部品を選択します。

集計は教材の固定R1 v1における同一展示の uses のみです。未観測のセルから根拠なしを確認でき、母数0は別表示します。R2-Aの原票検証を再利用し、表示件数を直接埋め込んでいません。

検証は `node --test docs/research/r2c/contract.test.mjs`。ブラウザー試験は専用CIで既存v11の固定Playwrightを使用します。作業環境はWork Cloud・Node 24／Python 3.12、正式CIは固定コンテナー・Node 22／Python 3.12。実機Safari・VoiceOverは対象外です。

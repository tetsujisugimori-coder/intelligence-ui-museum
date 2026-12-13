# CI〜CZ / R6 部品収集第2期
[親 #81](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/81)・[分類 #89](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/89)。旧 #114 のR6共通エンジンは変更せず、本稿は「収集系列」と呼ぶ。
- **IUM-CI-CZ-Review.html**：PCにも携帯幅にも対応する単体確認室。要点は初めから表示。正常・結果誤り・対象ずれ、同じ要求の再試行を比べられる。生データ接続なし。
- **IUM-R4-Review.html／IUM-R5-Review.html**：前回固定の閲覧・操作モデルから、動作停止時は操作を隠す確認版。R4は埋込みの強制フォーカスと配布用ダウンロードリンクを外し、R5は全角数字も受け付ける。iPhoneアプリの復帰不具合が直ったとはしていない。
- **r6-gap-register.json／r6-pilot.json**：前者6件は確認室掲載の実装用抜粋、後者は独立調査8候補と分類軸。並行するIDは研究候補であり、既存のGAP-001 #136を重複起票しない。先に調べた171展示を部品総数としない。
- **event-alignment.mjs**：固定R4の合成イベント対応比較。実トレースの対応を同名・同値・同時刻だけで推定しない。ステップ間差、同じイベント後の差、最終差を別判定する。
- **cu-public-get.json**：公開GitHubからの実取得の固定受領票。資料を表示するHTML内でMCP・APIは動かない。Memoの実データや設定は変更していない。
- **再開**：製品本体・既存CI証拠の改変なし。研究ブランチを取得して Node 24 で `node docs/research/ci-cz/r4-alignment-test.mjs` または同ディレクトリに移動し `node comparison-test.cjs IUM-CI-CZ-Review.html`。独自ブラウザー試験はPlaywright 1.56.1を `PW_MODULE`、Chromium/WPE格納場所を `BROWSER_BASE` で指定し `node review-browser.cjs IUM-CI-CZ-Review.html`。
- 研究配布と正式保全を区別。正式CI、Draft、長期保全、マージ、公開、本番、iPhoneは別判定。

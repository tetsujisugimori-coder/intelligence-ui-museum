# UI部品・分類対応図鑑 V2｜再開票
基準：第1次 `6a88d8942a4a57d6cae9c224e2eaf0026978002a` ／tree `090938a2481e10cf3297b3f740708d93d447a9ae`、R1 `b3a3469c03ffad9d4d3af0a457a0e65941f80c4e`、R2-A `b8c16e0a53cf872cff2680e13f9d40e8e640ef98`。SDK 0.2.2、公式固定ソース `0f00143c7a639906f1621fe58e1b6be7b5bea46d`、リリース `5a30ccba75283dd826ee99dfc506d87fde420a9f`。
1. 開く：単体 V2 HTMLは検索・参照。静的版はJavaScript不要。WindowsはZIP展開後 `START-CHECK.cmd`。Python/サーバー不要。実SDK見本が開けない場合は `official-v1.html` を別タブで開く。公開URLやネットワーク接続は不要。
2. 再生成：同じディレクトリーで `python generate.py deliver`。正本 `input.json` のID・分類を焼き直さない。第1次配布の実SDK HTMLを `official-v1.html` として置くと、SHA-256 `92ad0f3f00b303c0ade1fbcbd73c3e7b92fd1a2f9ecc9e8b58cfcfd3add66807` の原物のみ同梱可能。無いときは実物見本なしの明示付きで図鑑生成。SDK依存の更新は禁止。実SDKソース・ロックファイルは第1次固定版の `demo/` にある。
3. 試験：`python test_data.py`（正常4種出力、異常6種等）。ブラウザーはPlaywrightを用意して `python test_browser.py` と `python browser-check.py deliver/IUM-Component-Crosswalk-V2.html deliver/IUM-Component-Crosswalk-Static.html`。WebKitは `ENGINE=webkit`。ハードウェア試験ではない。
4. 配布のハッシュ・サイズは外部受領票および ZIP内 manifest。第三者ライセンスはZIP同梱。GPGの正式保全とLibrary受渡しを分離。
5. Formal CI前に、現時点のActions予算/上限停止/Artifact容量・保持、正式CIの回収・独立取得担当、適格な保全先を確認。現行 `ci.yml` は `pull_request` に反応するのでDraft自体が起動操作。main・既存PR・公開は変更しない。
6. 実機：iPhoneで静的一覧の目次→SelectControl→リンク→戻る。Safariで操作版を開ける場合は検索、文字拡大、外部リンク前後、閉じ方、VoiceOverを記録。ChatGPT内添付のプレビューとSafariは別。操作できなければ閉じて静的版を使い、公開やLAN設定変更は行わない。

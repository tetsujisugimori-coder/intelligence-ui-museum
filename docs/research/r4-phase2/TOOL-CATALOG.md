# 横断テスト・デバッグツール台帳

2026-12-11 JST。各行の固定参照で正本ファイルの所在を確認。実機欄は今回の棚卸しの判定。

| ID | 名称 | 所属・固定正本 | 用途・入出力 | 環境／依存 | 実機 | 技術状況 | 汎用化・優先度 | 重複候補 | 制約 | 保守候補 |
|---|---|---|---|---|---|---|---|---|---|---|
| IUM-01 | 試験票ポータル | [intelligence-ui-museum·9a6f1e0f](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/9a6f1e0fc008504b6fe24a530baf793194c58e12/docs/research/iphone-common/portal.js) | 判定・観測→入力画面・結果JSON | ブラウザー／DOM | 未確認 | #121技術PASS | 共通仕様候補・高 | LM-01 | 実機再試験待ち | intelligence-ui-museum担当 |
| IUM-02 | 保存と復元 | [intelligence-ui-museum·9a6f1e0f](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/9a6f1e0fc008504b6fe24a530baf793194c58e12/docs/research/iphone-common/ticket.mjs) | 版・試験票→保存／検証済み復元 | ブラウザー／ESM・Storage | 未確認 | #121技術PASS | 共通仕様候補・高 | CM-01 | HTTPとHTTPSは別オリジン | intelligence-ui-museum担当 |
| IUM-03 | LAN配信 | [intelligence-ui-museum·9a6f1e0f](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/9a6f1e0fc008504b6fe24a530baf793194c58e12/scripts/research/iphone-common/serve.py) | 静的資材・証明書→HTTP／HTTPS | Python標準 | 未確認 | #121技術PASS | 共通仕様候補・高 | LM-04 | 信頼済み証明書は所有者設定 | intelligence-ui-museum担当 |
| IUM-04 | 試験キット生成 | [intelligence-ui-museum·9a6f1e0f](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/9a6f1e0fc008504b6fe24a530baf793194c58e12/scripts/research/iphone-common/package.py) | Git版→配信用ZIPと目録 | Python・Git | 未確認 | #121技術PASS | 共通仕様候補・高 | LM-02 | 固定参照が必要 | intelligence-ui-museum担当 |
| IUM-05 | SHA-256照合 | [intelligence-ui-museum·9a6f1e0f](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/9a6f1e0fc008504b6fe24a530baf793194c58e12/scripts/research/iphone-common/verify.py) | 展開物・目録→検査結果 | Python標準 | 未確認 | #121技術PASS | 共通仕様候補・高 | GP-02 | 原票の出所は独立に照合 | intelligence-ui-museum担当 |
| IUM-06 | 状態・イベント検査 | [intelligence-ui-museum·b16aebcd](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/b16aebcdc03d74a300e39bf54b378b4b03e41313/docs/research/r4/contract.test.mjs) | 構成・イベント→検査結果 | Node／R4 | 未確認 | #118技術PASS | 用途特化・中 | IUM-07 | 教材固有の期待値あり | intelligence-ui-museum担当 |
| IUM-07 | 状態再生 | [intelligence-ui-museum·ba962407](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/ba962407121d68c26efcc00efda21d125a171979/docs/research/r3-phase2/contract.test.mjs) | 合成対話・操作列→再生結果 | Node／R3 | 未確認 | #116統合 | 用途特化・中 | IUM-06 | R3の対話契約を使用 | intelligence-ui-museum担当 |
| IUM-08 | はみ出し・文字拡大 | [intelligence-ui-museum·ba962407](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/ba962407121d68c26efcc00efda21d125a171979/scripts/research/ui-taxonomy-switch/browser.cjs) | 表示幅・拡大→画面・結果票 | Chromium/WebKit／Playwright | 未確認 | #117統合 | 共通仕様候補・高 | LM-03 | CSS拡大と実機設定を区別 | intelligence-ui-museum担当 |
| IUM-09 | アクセシビリティ回帰 | [intelligence-ui-museum·ba962407](https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/ba962407121d68c26efcc00efda21d125a171979/scripts/research/r2c/browser.cjs) | キー操作→フォーカス・表示 | Chromium/WebKit／Playwright | 未確認 | R2-C研究資産 | 共通仕様候補・高 | LM-03 | 実機VoiceOver別測定 | intelligence-ui-museum担当 |
| LM-01 | iPhoneポータル | [Loading-museum·631d9d18](https://github.com/tetsujisugimori-coder/Loading-museum/blob/631d9d18c8441759651cd35007dd2fa061cf3d3c/tools/iphone-portal/public/portal.mjs) | 試験入力→画面・結果 | ブラウザー／state.mjs | 未確認 | #106 Draft | 共通仕様候補・高 | IUM-01 | 展示固有条件あり | Loading-museum担当 |
| LM-02 | 試験票・配信生成 | [Loading-museum·631d9d18](https://github.com/tetsujisugimori-coder/Loading-museum/blob/631d9d18c8441759651cd35007dd2fa061cf3d3c/tools/iphone-portal/build.mjs) | カタログ・静的資材→配信物 | Node／カタログ | 未確認 | #106 Draft | 共通仕様候補・高 | IUM-04 | 結果形式互換未確認 | Loading-museum担当 |
| LM-03 | フォーカス観測 | [Loading-museum·c7ab36ab](https://github.com/tetsujisugimori-coder/Loading-museum/blob/c7ab36abb2654866eb34b8ee6d2e0623bdd37fb9/scripts/verify-phase5a-focus.mjs) | キー操作→フォーカス観測 | ブラウザー／Playwright | 未確認 | main資産 | 共通仕様候補・高 | IUM-09 | 対象展示に依存 | Loading-museum担当 |
| LM-04 | 試験用配信 | [Loading-museum·631d9d18](https://github.com/tetsujisugimori-coder/Loading-museum/blob/631d9d18c8441759651cd35007dd2fa061cf3d3c/tools/iphone-portal/serve.py) | 静的資材→試験URL | Python標準 | 未確認 | #106 Draft | 用途特化・中 | IUM-03 | LAN条件は実機で確認 | Loading-museum担当 |
| LM-05 | 画像表示検査 | [Loading-museum·c7ab36ab](https://github.com/tetsujisugimori-coder/Loading-museum/blob/c7ab36abb2654866eb34b8ee6d2e0623bdd37fb9/scripts/verify-image-crop-precision-browser.mjs) | 画像・編集操作→座標検査 | ブラウザー／Playwright | 未確認 | main資産 | 用途特化・中 | VP候補 | 3Dは未同定 | Loading-museum担当 |
| CM-01 | 保存競合管理 | [calculator-memo·31e667e8](https://github.com/tetsujisugimori-coder/calculator-memo/blob/31e667e891e98b699372ef8b6ee39811d60f0644/lib/storage-lock.ts) | 更新・ロック状態→更新制御 | ブラウザー／保存機構 | 未確認 | main実装 | 共通仕様候補・高 | IUM-02 | オリジン単位 | calculator-memo担当 |
| CM-02 | 保存環境診断 | [calculator-memo·31e667e8](https://github.com/tetsujisugimori-coder/calculator-memo/blob/31e667e891e98b699372ef8b6ee39811d60f0644/tests/storage-environment-stage3b7a.test.ts) | 故障対照→診断結果 | Node／TypeScript | 未確認 | main資産 | 共通仕様候補・高 | MN-01 | 合成対照 | calculator-memo担当 |
| CM-03 | バックアップ | [calculator-memo·31e667e8](https://github.com/tetsujisugimori-coder/calculator-memo/blob/31e667e891e98b699372ef8b6ee39811d60f0644/lib/storage-export.ts) | 保存記録→移行用JSON | ブラウザー／アプリ契約 | 未確認 | main実装 | 共通仕様候補・高 | IUM-02 | 個別形式を明示 | calculator-memo担当 |
| MN-01 | ブラウザー診断 | [memo·4237b937](https://github.com/tetsujisugimori-coder/memo/blob/4237b93735acb62e7e95934348119612c5188bce/experiments/mcp-search-worker-feasibility/diagnostic.js) | 隔離Worker・入力→診断票 | ブラウザー／Worker | 未確認 | 研究資産 | 用途特化・中 | CM-02 | 特定Worker向け | memo担当 |
| MN-02 | CI証拠検査 | [memo·4237b937](https://github.com/tetsujisugimori-coder/memo/blob/4237b93735acb62e7e95934348119612c5188bce/scripts/verify-ci-evidence.py) | CI証拠→照合結果 | Python／案件目録 | 未確認 | main資産 | 共通仕様候補・高 | GP-02 | 基準は案件別 | memo担当 |
| WK-01 | イベント観測 | [webkit-compatibility-lab·251d5edd](https://github.com/tetsujisugimori-coder/webkit-compatibility-lab/blob/251d5eddc272e62335b459575868b61fa09971ee/repro/r2215-stage4a/observer.cjs) | イベント→時系列票 | Node／観測ハーネス | 未確認 | 隔離研究資産 | 共通仕様候補・高 | AR-01 | 時刻の根拠が必要 | webkit-compatibility-lab担当 |
| WK-02 | 異常対照 | [webkit-compatibility-lab·251d5edd](https://github.com/tetsujisugimori-coder/webkit-compatibility-lab/blob/251d5eddc272e62335b459575868b61fa09971ee/repro/stage4b-synthetic/coordinator.cjs) | 合成信号→調停結果 | Node／合成契約 | 未確認 | 隔離研究資産 | 用途特化・中 | AR-02 | 自然切断の実測と区別 | webkit-compatibility-lab担当 |
| AR-01 | CIイベント観測 | [github-actions-reliability-lab·025d4ace](https://github.com/tetsujisugimori-coder/github-actions-reliability-lab/blob/025d4acebface0744ec3b0ff15e23b2c3078c614/supplement/stage-t/observer.cjs) | 実行イベント→観測結果 | Node／アダプタ | 未確認 | 合成研究資産 | 共通仕様候補・高 | WK-01 | ランナー条件に依存 | github-actions-reliability-lab担当 |
| AR-02 | 終了異常の分類 | [github-actions-reliability-lab·025d4ace](https://github.com/tetsujisugimori-coder/github-actions-reliability-lab/blob/025d4acebface0744ec3b0ff15e23b2c3078c614/supplement/termination.mjs) | 子処理の終了→分類 | Node／子プロセス | 未確認 | 合成研究資産 | 用途特化・中 | WK-02 | 全ランナーの保証は保留 | github-actions-reliability-lab担当 |
| GP-01 | 証拠引渡し | [git-preservation-gate·db3ab84a](https://github.com/tetsujisugimori-coder/git-preservation-gate/blob/db3ab84ad9fa43fc71d766e1b9adee465bfe6cca/tools/evidence_handoff/handoff.py) | ローカル証拠→引渡し票 | Python／承認値 | 未確認 | 中央研究資産 | 共通仕様候補・高 | GP-02 | 保存先認定別 | git-preservation-gate担当 |
| GP-02 | 保全先再取得照合 | [git-preservation-gate·db3ab84a](https://github.com/tetsujisugimori-coder/git-preservation-gate/blob/db3ab84ad9fa43fc71d766e1b9adee465bfe6cca/tools/preservation/readback.py) | 保存コピー・仕様→照合票 | Python／原物・保全契約 | 未確認 | 中央研究資産 | 共通仕様候補・高 | IUM-05 | 実行者を分離 | git-preservation-gate担当 |
| GP-03 | EAM台帳 | [git-preservation-gate·db3ab84a](https://github.com/tetsujisugimori-coder/git-preservation-gate/blob/db3ab84ad9fa43fc71d766e1b9adee465bfe6cca/tools/evidence-archive-manager/catalog.py) | 案件・所在→参照台帳 | Python／EAM目録 | 未確認 | N3統合済み | 用途特化・中 | GP-01 | 原物管理権限と分離 | git-preservation-gate担当 |

## 所在確認と追加調査

| 確認先 | 調査範囲・残件 |
|---|---|
| [chart-engine-lab](https://github.com/tetsujisugimori-coder/chart-engine-lab/tree/f824840cf4687462b9ac5fc79247e20acd6c8e28) | README。チャート描画・代替表の検証器は未同定 |
| [visual-presentation-lab](https://github.com/tetsujisugimori-coder/visual-presentation-lab/tree/bc1ab74a67cd4b0080b6a09b3c585da17bb3c41f) | 研究方針、カメラワーク、VPN-001。比較撮影条件をR4へ応用。汎用画像差分CLIと3D検査器は未同定 |
| [vscode-power-lab](https://github.com/tetsujisugimori-coder/vscode-power-lab/tree/6557520b082fca61dbfc81716e985de4a862fa30) | README。エディター上の独立検証導線を今後検討 |
| [google-ai-power-lab](https://github.com/tetsujisugimori-coder/google-ai-power-lab/tree/a1dbcbcd9b62f0dd6a4cfa1fb3101d75a20501e4) | README。エージェント向け実行来歴の専用ツールは未同定 |
| [Execution Trust Lab](https://github.com/tetsujisugimori-coder/execution-trust-lab) | GitHub連携で正式名とREADMEを確認。署名・固定版対応・一回消費台帳の研究。個別ツールの固定版試験は追加調査 |
| Evidence Archive Manager | 中央 kit 内のEAM N1〜N3を確認。独立リポジトリは未確認 |

画面差分の閾値、自然切断、エージェント向け実行来歴の評価は追加調査。故障対照は隔離した合成入力とし、iPhone Safari・VoiceOver・信頼済みHTTPSの実機記録は個別に管理する。
